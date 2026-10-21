import http from 'http';
import crypto from 'crypto';
import app from '../src/server';
import { prisma } from '../src/db';
import { passwordPolicySchema } from '../src/routes/auth.routes';
import { sanitizeString, sanitizeObject } from '../src/middleware/sanitizer';

let server: http.Server;
let baseUrl: string;

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`  ❌ FAIL: ${msg}`);
    throw new Error(msg);
  } else {
    console.log(`  ✓ PASS: ${msg}`);
  }
}

async function request(path: string, options: {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
} = {}): Promise<{ status: number; headers: Headers; body: any; rawText: string }> {
  const method = options.method || 'GET';
  const headers = { ...(options.headers || {}) };
  let bodyData: any = undefined;

  if (options.body !== undefined) {
    if (typeof options.body === 'string') {
      bodyData = options.body;
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    } else {
      bodyData = JSON.stringify(options.body);
      headers['Content-Type'] = 'application/json';
    }
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: bodyData
  });

  const rawText = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(rawText);
  } catch {
    json = null;
  }

  return { status: res.status, headers: res.headers, body: json, rawText };
}

async function runSecurityTestSuite() {
  console.log('\n=== SECURITY HARDENING & OWASP COMPLIANCE TEST SUITE ===\n');

  // Start test server on ephemeral port
  server = app.listen(0);
  const address = server.address() as any;
  baseUrl = `http://127.0.0.1:${address.port}`;
  console.log(`Test server running at ${baseUrl}`);

  let passedCount = 0;
  let totalCount = 0;

  async function test(name: string, fn: () => Promise<void>) {
    totalCount++;
    console.log(`\n--- Test ${totalCount}: ${name} ---`);
    try {
      await fn();
      passedCount++;
    } catch (e: any) {
      console.error(`  Test Failed: ${e.message}`);
    }
  }

  try {
    // ----------------------------------------------------
    // 1. Security Headers Verification
    // ----------------------------------------------------
    await test('Security Headers (Helmet & ASVS V14 Configuration)', async () => {
      const res = await request('/health');

      assert(res.status === 200, 'Health endpoint responds with 200 OK');
      assert(!res.headers.has('x-powered-by'), 'X-Powered-By header is removed/hidden');
      assert(res.headers.get('x-frame-options') === 'DENY', 'Anti-Clickjacking: X-Frame-Options is DENY');
      assert(res.headers.get('x-content-type-options') === 'nosniff', 'Anti-MIME Sniffing: X-Content-Type-Options is nosniff');
      assert(res.headers.has('content-security-policy'), 'Content-Security-Policy (CSP) header is present');
      assert(res.headers.has('strict-transport-security'), 'HSTS header is present');
      assert(res.headers.has('permissions-policy'), 'Permissions-Policy header is present');
    });

    // ----------------------------------------------------
    // 2. Strict CORS Whitelisting
    // ----------------------------------------------------
    await test('Strict CORS Configuration (Origin Whitelist & Credentials)', async () => {
      // Test 1: Whitelisted Origin
      const allowedRes = await request('/api/health', {
        headers: { Origin: 'http://localhost:5173' }
      });
      assert(
        allowedRes.headers.get('access-control-allow-origin') === 'http://localhost:5173',
        'Whitelisted origin is permitted (Access-Control-Allow-Origin match)'
      );
      assert(
        allowedRes.headers.get('access-control-allow-credentials') === 'true',
        'Credentials allowed for whitelisted origin'
      );

      // Test 2: Unauthorized / Malicious Origin
      const evilRes = await request('/api/health', {
        headers: { Origin: 'http://malicious-attacker-site.com' }
      });
      assert(
        evilRes.headers.get('access-control-allow-origin') !== 'http://malicious-attacker-site.com',
        'Malicious origin is rejected (No Access-Control-Allow-Origin granted)'
      );
    });

    // ----------------------------------------------------
    // 3. Request Body Size & Malformed JSON Protection
    // ----------------------------------------------------
    await test('Malformed JSON Payload Graceful Rejection', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"invalidJson": unquotedValue, '
      });

      assert(res.status === 400, 'Malformed JSON returns HTTP 400 Bad Request');
      assert(res.body?.code === 'MALFORMED_JSON_PAYLOAD', 'Returns clean error code MALFORMED_JSON_PAYLOAD');
      assert(!res.rawText.includes('SyntaxError: Unexpected token'), 'Does not leak internal stack trace');
    });

    // ----------------------------------------------------
    // 4. Input Sanitization & Anti-XSS Middleware
    // ----------------------------------------------------
    await test('Input Sanitization & Anti-XSS Sanitizer', async () => {
      const dirty = '<script>alert("xss")</script>Phonics Masterclass';
      const clean = sanitizeString(dirty);
      assert(!clean.includes('<script>'), 'Sanitizer strips <script> tags');
      assert(!clean.includes('alert('), 'Sanitizer removes script body');
      assert(clean.includes('Phonics Masterclass'), 'Sanitizer retains safe textual content');

      const nullByteString = 'file\0name.pdf';
      assert(sanitizeString(nullByteString) === 'filename.pdf', 'Sanitizer strips poison null bytes');

      const protoPayload = {
        title: 'Safe Title',
        __proto__: { isAdmin: true },
        nested: { payload: '<script>evil()</script>Good content' }
      };
      const sanitized = sanitizeObject(protoPayload) as any;
      assert(sanitized.title === 'Safe Title', 'Preserves clean object keys');
      assert(!sanitized.nested.payload.includes('<script>'), 'Recursively cleans nested objects');
    });

    // ----------------------------------------------------
    // 5. OWASP ASVS Password Policy Enforcement
    // ----------------------------------------------------
    await test('Password Complexity Policy (OWASP ASVS V2.1)', async () => {
      // Too short (< 8 chars)
      const shortCheck = passwordPolicySchema.safeParse('Ab1!');
      assert(!shortCheck.success, 'Rejects password shorter than 8 characters');

      // No uppercase
      const noUpperCheck = passwordPolicySchema.safeParse('lowercasenumber1!');
      assert(!noUpperCheck.success, 'Rejects password with no uppercase characters');

      // No lowercase
      const noLowerCheck = passwordPolicySchema.safeParse('UPPERCASENUMBER1!');
      assert(!noLowerCheck.success, 'Rejects password with no lowercase characters');

      // No number or symbol
      const noNumSymCheck = passwordPolicySchema.safeParse('OnlyLettersPassword');
      assert(!noNumSymCheck.success, 'Rejects password with no numbers or special symbols');

      // Strong password
      const strongCheck = passwordPolicySchema.safeParse('VkaAcademy#2026!');
      assert(strongCheck.success, 'Accepts compliant strong password');
    });

    // ----------------------------------------------------
    // 6. Payment Webhook Security (HMAC-SHA256 Verification)
    // ----------------------------------------------------
    await test('Payment Webhook Cryptographic Signature Verification', async () => {
      const testSecret = 'test_webhook_signing_secret_32bytes_minimum_length';
      process.env.PAYMENT_WEBHOOK_SECRET = testSecret;

      const webhookPayload = JSON.stringify({
        paymentId: 'test-payment-id',
        status: 'COMPLETED',
        invoiceNumber: 'INV-TEST-001'
      });

      // Attempt 1: No Signature Header
      const noSigRes = await request('/api/payments/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: webhookPayload
      });
      assert(noSigRes.status === 401, 'Unsigned webhook request rejected with 401 Unauthorized');
      assert(noSigRes.body?.code === 'MISSING_SIGNATURE', 'Returns MISSING_SIGNATURE error code');

      // Attempt 2: Forged / Invalid Signature (valid 64-char hex format but wrong HMAC)
      const fakeSigRes = await request('/api/payments/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
        },
        body: webhookPayload
      });
      assert(fakeSigRes.status === 403, 'Forged signature rejected with 403 Forbidden');
      assert(fakeSigRes.body?.code === 'INVALID_SIGNATURE', 'Returns INVALID_SIGNATURE error code');

      // Attempt 3: Valid HMAC-SHA256 Signature
      const validSignature = crypto
        .createHmac('sha256', testSecret)
        .update(webhookPayload)
        .digest('hex');

      const validSigRes = await request('/api/payments/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': validSignature
        },
        body: webhookPayload
      });
      // Should authenticate signature, then either 501 (gateway inactive), 404 (if ID not found), or 200 - NOT 401 or 403
      assert(
        validSigRes.status === 501 || validSigRes.status === 404 || validSigRes.status === 200,
        'Valid HMAC signature successfully passes cryptographic verification'
      );
    });

    // ----------------------------------------------------
    // 7. Rate Limiting Headers
    // ----------------------------------------------------
    await test('Rate Limiter Standards & Header Exposure', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: { email: 'nonexistent@vka.com', password: 'Password123!' }
      });

      assert(res.headers.has('ratelimit-limit'), 'Returns standard RateLimit-Limit header');
      assert(res.headers.has('ratelimit-remaining'), 'Returns standard RateLimit-Remaining header');
    });

    // ----------------------------------------------------
    // 8. 404 Route Protection & Safe Error Handling
    // ----------------------------------------------------
    await test('Safe 404 Handler & Non-Disclosure of System Internals', async () => {
      const res = await request('/api/non-existent-resource-endpoint-12345');
      assert(res.status === 404, 'Undefined API route returns HTTP 404');
      assert(res.body?.code === 'ROUTE_NOT_FOUND', 'Returns structured JSON ROUTE_NOT_FOUND error');
      assert(!res.rawText.includes('Cannot GET /api/'), 'Does not use default unhandled Express HTML error page');
    });

  } finally {
    if (server) {
      server.close();
    }
    await prisma.$disconnect();
  }

  console.log('\n=============================================');
  console.log(`TOTAL SECURITY TESTS: ${totalCount}`);
  console.log(`PASSED:               ${passedCount}`);
  console.log(`FAILED:               ${totalCount - passedCount}`);
  console.log('=============================================\n');

  if (passedCount === totalCount) {
    console.log('🛡️ ALL SECURITY HARDENING COMPLIANCE TESTS PASSED!\n');
    process.exit(0);
  } else {
    console.error('❌ SOME TESTS FAILED!\n');
    process.exit(1);
  }
}

runSecurityTestSuite().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
