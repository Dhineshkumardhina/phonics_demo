import assert from 'node:assert';
import { Readable } from 'stream';
import { StorageService } from '../../src/services/storage.service';
import { prisma, isDbConnected } from '../../src/db/prisma';

let passed = 0;
let failed = 0;

function testAssert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
    console.log(`  ✅ PASS: ${msg}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${msg}`);
    throw new Error(`Test failed: ${msg}`);
  }
}

async function streamToBuffer(readable: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of readable) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function runStorageRegressionSuite() {
  console.log('=================================================================');
  console.log('  VULN-AUDIT-08: MULTI-TIERED EDGE RECEIPT STORAGE TEST SUITE   ');
  console.log('=================================================================\n');

  const testFilePayload = Buffer.from('TEST_RECEIPT_IMAGE_BINARY_DATA_XYZ_12345');
  const filename = `test_edge_proof_${Date.now()}.png`;
  const mimeType = 'image/png';

  // -----------------------------------------------------------------
  // 1. Edge Worker Runtime (No R2 credentials) -> PostgreSQL Persistence
  // -----------------------------------------------------------------
  console.log('--- 1. Cloudflare Worker Edge Runtime: PostgreSQL Durable Persistence ---');
  {
    // Simulate Cloudflare Worker edge environment (read-only filesystem, CF_WORKER=true)
    const prevCf = process.env.CF_WORKER;
    const prevAccId = process.env.R2_ACCOUNT_ID;
    process.env.CF_WORKER = 'true';
    delete process.env.R2_ACCOUNT_ID; // Ensure S3 credentials are not used

    try {
      const uploadResult = await StorageService.uploadReceipt(testFilePayload, filename, mimeType);
      testAssert(
        uploadResult.storageProvider === 'DATABASE',
        `Worker environment persisted receipt via PostgreSQL (provider: ${uploadResult.storageProvider})`
      );
      testAssert(uploadResult.size === testFilePayload.length, 'Persisted byte length matches source buffer');

      // Verify retrieval stream from PostgreSQL
      const retrieved = await StorageService.getReceiptStream(filename);
      testAssert(!!retrieved.stream, 'Receipt stream created successfully from database storage');
      testAssert(retrieved.contentType === mimeType, `Preserved MIME type: ${retrieved.contentType}`);

      const streamedBuffer = await streamToBuffer(retrieved.stream);
      testAssert(
        streamedBuffer.equals(testFilePayload),
        'Streamed receipt binary data matches original payload bit-for-bit'
      );

      // Verify record exists in PostgreSQL SystemSetting table
      const dbRecord = await prisma.systemSetting.findUnique({
        where: { key: `receipt:${filename}` },
      });
      testAssert(!!dbRecord, 'PostgreSQL system_settings table contains receipt record');

      // Verify deletion
      await StorageService.deleteReceipt(filename);
      const postDelete = await prisma.systemSetting.findUnique({
        where: { key: `receipt:${filename}` },
      });
      testAssert(!postDelete, 'Receipt record deleted cleanly from PostgreSQL');
    } finally {
      process.env.CF_WORKER = prevCf;
      if (prevAccId) process.env.R2_ACCOUNT_ID = prevAccId;
    }
  }

  // -----------------------------------------------------------------
  // 2. Cloudflare Worker Native R2 Bucket Binding (env.RECEIPTS_BUCKET)
  // -----------------------------------------------------------------
  console.log('\n--- 2. Cloudflare Worker Native R2 Bucket Binding ---');
  {
    const r2Store = new Map<string, { buffer: Buffer; meta: any }>();
    const mockWorkerR2 = {
      put: async (key: string, body: Buffer, options: any) => {
        r2Store.set(key, { buffer: body, meta: options?.httpMetadata });
      },
      get: async (key: string) => {
        const item = r2Store.get(key);
        if (!item) return null;
        return {
          size: item.buffer.length,
          httpMetadata: item.meta,
          arrayBuffer: async () => item.buffer.buffer.slice(item.buffer.byteOffset, item.buffer.byteOffset + item.buffer.byteLength),
        };
      },
      delete: async (key: string) => {
        r2Store.delete(key);
      },
    };

    (globalThis as any).__CF_ENV__ = {
      RECEIPTS_BUCKET: mockWorkerR2,
    };

    try {
      const r2Filename = `worker_r2_receipt_${Date.now()}.png`;
      const uploadResult = await StorageService.uploadReceipt(testFilePayload, r2Filename, mimeType);
      testAssert(uploadResult.storageProvider === 'R2', 'Persisted via native Cloudflare Worker R2 binding');
      testAssert(r2Store.has(`receipts/${r2Filename}`), 'Mock R2 bucket contains uploaded object key');

      const retrieved = await StorageService.getReceiptStream(r2Filename);
      const streamedBuf = await streamToBuffer(retrieved.stream);
      testAssert(streamedBuf.equals(testFilePayload), 'Retrieved stream from native Worker R2 matches payload');

      await StorageService.deleteReceipt(r2Filename);
      testAssert(!r2Store.has(`receipts/${r2Filename}`), 'Object deleted from Worker R2 bucket');
    } finally {
      delete (globalThis as any).__CF_ENV__;
    }
  }

  // -----------------------------------------------------------------
  // 3. Path Traversal & Identifier Manipulation Protection
  // -----------------------------------------------------------------
  console.log('\n--- 3. Path Traversal Protection ---');
  {
    let traversalBlocked = false;
    try {
      await StorageService.uploadReceipt(testFilePayload, '../../etc/passwd', mimeType);
    } catch (err: any) {
      traversalBlocked = err.message?.includes('traversal');
    }
    testAssert(traversalBlocked, 'Directory traversal attempt in filename strictly rejected with error');
  }

  console.log('\n=================================================================');
  console.log(`TOTAL VULN-AUDIT-08 TESTS: ${passed + failed}`);
  console.log(`PASSED:                    ${passed}`);
  console.log(`FAILED:                    ${failed}`);
  console.log('=================================================================\n');
}

runStorageRegressionSuite()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Test suite failed:', err);
    process.exit(1);
  });
