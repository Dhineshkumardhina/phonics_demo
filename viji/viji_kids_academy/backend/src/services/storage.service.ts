import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import { UPLOAD_STORAGE_DIR, verifyPathSafety } from '../middleware/fileSecurity';
import { prisma, isDbConnected } from '../db/prisma';

export interface UploadResult {
  storageKey: string;
  storageProvider: 'R2' | 'LOCAL' | 'DATABASE' | 'MEMORY';
  size: number;
}

export class StorageService {
  private static s3Client: S3Client | null = null;
  private static bucketName: string = process.env.R2_BUCKET_NAME || '';

  // Ephemeral in-memory caches for fallback when disk & database are unavailable in mock/unit tests
  private static receiptMemoryCache: Map<string, { buffer: Buffer; mimeType: string; uploadedAt: string }> = new Map();
  private static fileMemoryCache: Map<string, { buffer: Buffer; mimeType: string; uploadedAt: string }> = new Map();

  /**
   * Accesses native Cloudflare Worker R2 bucket binding if present in edge environment
   */
  public static getWorkerR2Bucket(): any {
    const env = (globalThis as any).__CF_ENV__;
    if (!env || typeof env !== 'object') return null;
    return env.RECEIPTS_BUCKET || env.R2_BUCKET || env.BUCKET || null;
  }

  /**
   * Checks whether Cloudflare R2 is configured either via native Worker binding or S3 API credentials
   */
  public static isR2Configured(): boolean {
    if (this.getWorkerR2Bucket()) {
      return true;
    }
    return Boolean(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    );
  }

  private static getS3Client(): S3Client {
    if (!this.s3Client) {
      const accountId = process.env.R2_ACCOUNT_ID;
      const accessKeyId = process.env.R2_ACCESS_KEY_ID || '';
      const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || '';

      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.bucketName = process.env.R2_BUCKET_NAME || '';
    }
    return this.s3Client;
  }

  /**
   * Generates a collision-resistant, non-predictable storage object key
   */
  public static generateObjectKey(originalFilename: string): string {
    const ext = path.extname(originalFilename).toLowerCase();
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '/');
    const randomId = crypto.randomUUID();
    return `academy/${datePrefix}/${randomId}${ext}`;
  }

  /**
   * Uploads file to Cloudflare R2, PostgreSQL database, or local disk fallback
   */
  public static async uploadFile(
    fileBuffer: Buffer,
    originalFilename: string,
    mimeType: string
  ): Promise<UploadResult> {
    const objectKey = this.generateObjectKey(originalFilename);

    // Tier 1: Cloudflare Worker Native R2 Bucket Binding
    const workerBucket = this.getWorkerR2Bucket();
    if (workerBucket) {
      try {
        await workerBucket.put(objectKey, fileBuffer, {
          httpMetadata: { contentType: mimeType },
          customMetadata: { uploadedAt: new Date().toISOString() },
        });
        return {
          storageKey: objectKey,
          storageProvider: 'R2',
          size: fileBuffer.length,
        };
      } catch (err) {
        console.warn('Worker R2 put failed, attempting subsequent tiers:', err);
      }
    }

    // Tier 2: S3-Compatible Cloudflare R2 Object Storage
    const hasS3Creds = Boolean(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    );
    if (hasS3Creds) {
      try {
        const client = this.getS3Client();
        await client.send(
          new PutObjectCommand({
            Bucket: this.bucketName,
            Key: objectKey,
            Body: fileBuffer,
            ContentType: mimeType,
            Metadata: {
              uploadedAt: new Date().toISOString(),
            },
          })
        );

        return {
          storageKey: objectKey,
          storageProvider: 'R2',
          size: fileBuffer.length,
        };
      } catch (s3Err) {
        console.warn('S3 R2 put failed, attempting subsequent tiers:', s3Err);
      }
    }

    // Tier 3: Local Disk Fallback (Node.js servers / local dev with writable filesystem)
    if (!process.env.CF_WORKER && !process.env.CF_PAGES) {
      try {
        const localPath = path.resolve(UPLOAD_STORAGE_DIR, objectKey);
        const localDir = path.dirname(localPath);
        if (!fs.existsSync(localDir)) {
          fs.mkdirSync(localDir, { recursive: true });
        }

        if (!verifyPathSafety(localPath)) {
          throw new Error('Path traversal detected in storage path resolution');
        }

        await fs.promises.writeFile(localPath, fileBuffer);

        return {
          storageKey: objectKey,
          storageProvider: 'LOCAL',
          size: fileBuffer.length,
        };
      } catch (err: any) {
        if (err.message?.includes('Path traversal')) throw err;
        // Local write failed (e.g. read-only filesystem); proceed to database persistence
      }
    }

    // Tier 4: PostgreSQL Database Persistent Fallback
    try {
      if (isDbConnected()) {
        await prisma.systemSetting.upsert({
          where: { key: `file:${objectKey}` },
          update: {
            value: {
              objectKey,
              originalFilename,
              mimeType,
              size: fileBuffer.length,
              dataBase64: fileBuffer.toString('base64'),
              uploadedAt: new Date().toISOString(),
            },
            updatedAt: new Date(),
          },
          create: {
            key: `file:${objectKey}`,
            value: {
              objectKey,
              originalFilename,
              mimeType,
              size: fileBuffer.length,
              dataBase64: fileBuffer.toString('base64'),
              uploadedAt: new Date().toISOString(),
            },
          },
        });

        return {
          storageKey: objectKey,
          storageProvider: 'DATABASE',
          size: fileBuffer.length,
        };
      }
    } catch (dbErr) {
      console.warn('Database file persistence fallback warning:', dbErr);
    }

    // Tier 5: Ephemeral Memory Cache
    this.fileMemoryCache.set(objectKey, {
      buffer: fileBuffer,
      mimeType,
      uploadedAt: new Date().toISOString(),
    });

    return {
      storageKey: objectKey,
      storageProvider: 'MEMORY',
      size: fileBuffer.length,
    };
  }

  /**
   * Generates temporary signed access URL (e.g. 15 minutes) for Cloudflare R2
   */
  public static async getSignedDownloadUrl(
    storageKey: string,
    expiresInSeconds = 900
  ): Promise<string | null> {
    const hasS3Creds = Boolean(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    );
    if (!hasS3Creds) {
      return null;
    }

    const client = this.getS3Client();
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: storageKey,
    });

    return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
  }

  /**
   * Reads file stream for downloading / streaming across all storage tiers
   */
  public static async getFileStream(
    storageKey: string
  ): Promise<{ stream: Readable; contentLength?: number; contentType?: string }> {
    // 1. Worker Native R2
    const workerBucket = this.getWorkerR2Bucket();
    if (workerBucket) {
      try {
        const obj = await workerBucket.get(storageKey);
        if (obj) {
          const arrayBuf = await obj.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          return {
            stream: Readable.from(buf),
            contentLength: obj.size,
            contentType: obj.httpMetadata?.contentType || 'application/octet-stream',
          };
        }
      } catch {
        // Fall through
      }
    }

    // 2. Cloudflare R2 S3 API
    const hasS3Creds = Boolean(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    );
    if (hasS3Creds) {
      try {
        const client = this.getS3Client();
        const response = await client.send(
          new GetObjectCommand({
            Bucket: this.bucketName,
            Key: storageKey,
          })
        );

        return {
          stream: response.Body as Readable,
          contentLength: response.ContentLength,
          contentType: response.ContentType,
        };
      } catch {
        // Fall through
      }
    }

    // 3. PostgreSQL Database
    try {
      if (isDbConnected()) {
        const record = await prisma.systemSetting.findUnique({
          where: { key: `file:${storageKey}` },
        });
        if (record && record.value && typeof record.value === 'object') {
          const val = record.value as any;
          if (val.dataBase64) {
            const buf = Buffer.from(val.dataBase64, 'base64');
            return {
              stream: Readable.from(buf),
              contentLength: buf.length,
              contentType: val.mimeType || 'application/octet-stream',
            };
          }
        }
      }
    } catch {
      // Fall through
    }

    // 4. Memory Cache
    const inMem = this.fileMemoryCache.get(storageKey);
    if (inMem) {
      return {
        stream: Readable.from(inMem.buffer),
        contentLength: inMem.buffer.length,
        contentType: inMem.mimeType,
      };
    }

    // 5. Local file fallback
    const localPath = path.resolve(UPLOAD_STORAGE_DIR, storageKey);
    if (verifyPathSafety(localPath) && fs.existsSync(localPath)) {
      const stat = await fs.promises.stat(localPath);
      return {
        stream: fs.createReadStream(localPath),
        contentLength: stat.size,
      };
    }

    throw new Error('File not found in storage');
  }

  /**
   * Secure receipt storage directory
   */
  public static getReceiptsDir(): string {
    return path.resolve(UPLOAD_STORAGE_DIR, 'receipts');
  }

  /**
   * Uploads payment receipt/screenshot with multi-tiered persistence:
   * Tier 1: Cloudflare Worker Native R2 bucket binding (env.RECEIPTS_BUCKET)
   * Tier 2: S3-Compatible Cloudflare R2 object storage credentials
   * Tier 3: Local disk persistence (in Node.js server/dev environments)
   * Tier 4: PostgreSQL durable database storage (SystemSetting table) for edge Workers lacking R2
   * Tier 5: Ephemeral memory cache fallback
   */
  public static async uploadReceipt(
    fileBuffer: Buffer,
    filename: string,
    mimeType: string
  ): Promise<UploadResult> {
    const receiptsDir = this.getReceiptsDir();
    const localPath = path.resolve(receiptsDir, filename);
    if (!verifyPathSafety(localPath, receiptsDir) || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new Error('Path traversal detected in receipt storage path resolution');
    }

    const objectKey = `receipts/${filename}`;

    // Tier 1: Cloudflare Worker Native R2 Bucket Binding
    const workerBucket = this.getWorkerR2Bucket();
    if (workerBucket) {
      try {
        await workerBucket.put(objectKey, fileBuffer, {
          httpMetadata: { contentType: mimeType },
          customMetadata: { uploadedAt: new Date().toISOString() },
        });
        return {
          storageKey: objectKey,
          storageProvider: 'R2',
          size: fileBuffer.length,
        };
      } catch (err) {
        console.warn('Worker R2 receipt upload failed, trying subsequent tiers:', err);
      }
    }

    // Tier 2: S3-Compatible Cloudflare R2 Object Storage
    const hasS3Creds = Boolean(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    );
    if (hasS3Creds) {
      try {
        const client = this.getS3Client();
        await client.send(
          new PutObjectCommand({
            Bucket: this.bucketName,
            Key: objectKey,
            Body: fileBuffer,
            ContentType: mimeType,
            Metadata: {
              uploadedAt: new Date().toISOString(),
            },
          })
        );

        return {
          storageKey: objectKey,
          storageProvider: 'R2',
          size: fileBuffer.length,
        };
      } catch (s3Err) {
        console.warn('S3 R2 receipt upload failed, trying subsequent tiers:', s3Err);
      }
    }

    // Tier 3: Local Disk Fallback (active in Node.js server / dev environments with writable filesystem)
    if (!process.env.CF_WORKER && !process.env.CF_PAGES) {
      try {
        if (!fs.existsSync(receiptsDir)) {
          fs.mkdirSync(receiptsDir, { recursive: true });
        }

        await fs.promises.writeFile(localPath, fileBuffer);

        return {
          storageKey: objectKey,
          storageProvider: 'LOCAL',
          size: fileBuffer.length,
        };
      } catch (fsErr: any) {
        if (fsErr.message?.includes('Path traversal')) throw fsErr;
        // On read-only filesystem (e.g. edge worker), fall through to database persistence
      }
    }

    // Tier 4: PostgreSQL Database Persistent Fallback
    // Guarantees persistence on Cloudflare Workers edge runtime even without live R2 credentials!
    try {
      if (isDbConnected()) {
        await prisma.systemSetting.upsert({
          where: { key: `receipt:${filename}` },
          update: {
            value: {
              filename,
              mimeType,
              size: fileBuffer.length,
              dataBase64: fileBuffer.toString('base64'),
              uploadedAt: new Date().toISOString(),
            },
            updatedAt: new Date(),
          },
          create: {
            key: `receipt:${filename}`,
            value: {
              filename,
              mimeType,
              size: fileBuffer.length,
              dataBase64: fileBuffer.toString('base64'),
              uploadedAt: new Date().toISOString(),
            },
          },
        });

        return {
          storageKey: objectKey,
          storageProvider: 'DATABASE',
          size: fileBuffer.length,
        };
      }
    } catch (dbErr) {
      console.warn('Database receipt persistence fallback warning:', dbErr);
    }

    // Tier 5: Ephemeral Memory Cache
    this.receiptMemoryCache.set(filename, {
      buffer: fileBuffer,
      mimeType,
      uploadedAt: new Date().toISOString(),
    });

    return {
      storageKey: objectKey,
      storageProvider: 'MEMORY',
      size: fileBuffer.length,
    };
  }

  /**
   * Retrieves payment receipt stream seamlessly across Worker R2, S3 R2, PostgreSQL, memory, or local disk
   */
  public static async getReceiptStream(
    filename: string
  ): Promise<{ stream: Readable; contentLength?: number; contentType?: string }> {
    const receiptsDir = this.getReceiptsDir();
    const localPath = path.resolve(receiptsDir, filename);
    if (!verifyPathSafety(localPath, receiptsDir) || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new Error('Path traversal detected in receipt storage path resolution');
    }

    const objectKey = `receipts/${filename}`;

    // 1. Worker Native R2
    const workerBucket = this.getWorkerR2Bucket();
    if (workerBucket) {
      try {
        const obj = await workerBucket.get(objectKey);
        if (obj) {
          const arrayBuf = await obj.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          return {
            stream: Readable.from(buf),
            contentLength: obj.size,
            contentType: obj.httpMetadata?.contentType || 'application/octet-stream',
          };
        }
      } catch {
        // Fall through
      }
    }

    // 2. Cloudflare R2 S3 API
    const hasS3Creds = Boolean(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    );
    if (hasS3Creds) {
      try {
        const client = this.getS3Client();
        const response = await client.send(
          new GetObjectCommand({
            Bucket: this.bucketName,
            Key: objectKey,
          })
        );

        return {
          stream: response.Body as Readable,
          contentLength: response.ContentLength,
          contentType: response.ContentType,
        };
      } catch {
        // Fall through
      }
    }

    // 3. PostgreSQL Database Persistent Storage
    try {
      if (isDbConnected()) {
        const record = await prisma.systemSetting.findUnique({
          where: { key: `receipt:${filename}` },
        });
        if (record && record.value && typeof record.value === 'object') {
          const val = record.value as any;
          if (val.dataBase64) {
            const buf = Buffer.from(val.dataBase64, 'base64');
            return {
              stream: Readable.from(buf),
              contentLength: buf.length,
              contentType: val.mimeType || 'application/octet-stream',
            };
          }
        }
      }
    } catch {
      // Fall through
    }

    // 4. In-Memory Cache Fallback
    const inMem = this.receiptMemoryCache.get(filename);
    if (inMem) {
      return {
        stream: Readable.from(inMem.buffer),
        contentLength: inMem.buffer.length,
        contentType: inMem.mimeType,
      };
    }

    if (fs.existsSync(localPath)) {
      const stat = await fs.promises.stat(localPath);
      const ext = path.extname(filename).toLowerCase();
      const mimeMap: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.pdf': 'application/pdf',
      };

      return {
        stream: fs.createReadStream(localPath),
        contentLength: stat.size,
        contentType: mimeMap[ext] || 'application/octet-stream',
      };
    }

    throw new Error('Receipt file not found in storage');
  }

  /**
   * Deletes file or receipt across all storage tiers
   */
  public static async deleteFile(storageKey: string): Promise<void> {
    const rawFilename = storageKey.replace(/^receipts\//, '');

    // 1. Worker Native R2
    const workerBucket = this.getWorkerR2Bucket();
    if (workerBucket) {
      try {
        await workerBucket.delete(storageKey);
      } catch {}
    }

    // 2. Cloudflare R2 S3 API
    const hasS3Creds = Boolean(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    );
    if (hasS3Creds) {
      try {
        const client = this.getS3Client();
        await client.send(
          new DeleteObjectCommand({
            Bucket: this.bucketName,
            Key: storageKey,
          })
        );
      } catch {}
    }

    // 3. PostgreSQL Database
    try {
      if (isDbConnected()) {
        await prisma.systemSetting.deleteMany({
          where: {
            OR: [
              { key: `file:${storageKey}` },
              { key: `receipt:${rawFilename}` },
            ],
          },
        });
      }
    } catch {}

    // 4. In-Memory Caches
    this.fileMemoryCache.delete(storageKey);
    this.receiptMemoryCache.delete(rawFilename);

    // 5. Local file
    const localPath = path.resolve(UPLOAD_STORAGE_DIR, storageKey);
    if (verifyPathSafety(localPath) && fs.existsSync(localPath)) {
      try {
        await fs.promises.unlink(localPath);
      } catch {}
    }
  }

  /**
   * Deletes payment receipt across all storage tiers
   */
  public static async deleteReceipt(filename: string): Promise<void> {
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new Error('Path traversal detected in receipt storage path resolution');
    }
    await this.deleteFile(`receipts/${filename}`);
  }
}
