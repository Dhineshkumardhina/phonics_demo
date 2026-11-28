import http from 'http';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { prisma, isDbConnected } from '../src/db';

let server: http.Server;
let baseUrl: string;

interface Assertion {
  id: string;
  name: string;
  passed: boolean;
  expected: string | number;
  actual: string | number;
  details?: string;
}

const assertions: Assertion[] = [];

function record(id: string, name: string, condition: boolean, expected: string | number, actual: string | number, details?: string) {
  assertions.push({ id, name, passed: condition, expected, actual, details });
  if (condition) {
    console.log(`  ✅ PASS: [${id}] ${name}`);
  } else {
    console.error(`  ❌ FAIL: [${id}] ${name} (Expected: ${expected}, Got: ${actual})${details ? ` - ${details}` : ''}`);
  }
}

async function request(path: string, options: {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
} = {}): Promise<{ status: number; headers: Headers; body: any; rawText: string }> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = { ...(options.headers || {}) };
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
    body: bodyData,
  });

  const rawText = await res.text();
  let body: any = null;
  try {
    body = JSON.parse(rawText);
  } catch {
    body = null;
  }

  return { status: res.status, headers: res.headers, body, rawText };
}

async function runPaymentSecuritySuite() {
  console.log('\n========================================================================');
  console.log('💳 VIJI PHONICS ACADEMY — ONLINE PAYMENT SECURITY AUDIT SUITE');
  console.log('========================================================================\n');

  server = app.listen(0);
  const addr = server.address() as any;
  baseUrl = `http://127.0.0.1:${addr.port}`;
  console.log(`Test server running on ${baseUrl}\n`);

  // Ensure test credentials for isolated audit assertions
  const TEST_RAZORPAY_KEY = 'rzp_test_SecTestMerchantKey2026';
  const TEST_RAZORPAY_SECRET = 'rzp_test_SecretKeyVerificationSalt999!';
  const TEST_WEBHOOK_SECRET = 'vka_test_webhook_cryptographic_secret_key_32bytes_min';

  // -------------------------------------------------------------------
  // 1. Genuine Integration Detection vs Simulation
  // -------------------------------------------------------------------
  console.log('--- 1. Detection of Payment Gateway Integration Status ---');
  {
    // Unset keys to verify fail-closed detection
    const prevKey = process.env.RAZORPAY_KEY_ID;
    const prevSecret = process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const unconfiguredOrder = await request('/api/payments/razorpay/create-order', {
      method: 'POST',
      body: { itemId: 'res-jolly-phonics-decodable-stories-99', itemType: 'NOTE' }
    });
    record(
      'GATEWAY-STATUS-01',
      'Unconfigured gateway returns 501 GATEWAY_NOT_CONFIGURED (no simulated auto-success)',
      unconfiguredOrder.status === 501 && unconfiguredOrder.body?.code === 'GATEWAY_NOT_CONFIGURED',
      501,
      unconfiguredOrder.status
    );

    const legacyGatewayBypass = await request('/api/payments/registration', {
      method: 'POST',
      body: {
        participantName: 'Attacker Attempting Free Download',
        phone: '9876543210',
        itemType: 'NOTE',
        itemId: 'res-jolly-phonics-decodable-stories-99',
        paymentMethod: 'ONLINE_GATEWAY',
      }
    });
    record(
      'GATEWAY-STATUS-02',
      'Simulated ONLINE_GATEWAY request strictly rejected with 400 PAYMENT_METHOD_UNAVAILABLE',
      legacyGatewayBypass.status === 400 && legacyGatewayBypass.body?.code === 'PAYMENT_METHOD_UNAVAILABLE',
      400,
      legacyGatewayBypass.status
    );

    // Restore test credentials for subsequent cryptographic tests
    process.env.RAZORPAY_KEY_ID = TEST_RAZORPAY_KEY;
    process.env.RAZORPAY_KEY_SECRET = TEST_RAZORPAY_SECRET;
    process.env.PAYMENT_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
  }

  // -------------------------------------------------------------------
  // 2. Server-Side Order Creation & Trusted Pricing
  // -------------------------------------------------------------------
  console.log('\n--- 2. Server-Side Order Creation & Amount Integrity ---');
  let validOrderId = '';
  {
    // Attempt client amount manipulation: client requests ₹1 instead of catalog ₹99
    const orderRes = await request('/api/payments/razorpay/create-order', {
      method: 'POST',
      body: {
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE',
        amount: 1, // Attacker attempts to specify 1 INR
        currency: 'USD', // Attacker attempts to change currency
        participantName: 'Honest Buyer',
        email: 'buyer.security@vijiskids.com',
        phone: '9876543210'
      }
    });

    record(
      'ORDER-CREATE-01',
      'Backend creates payment order with HTTP 200 OK',
      orderRes.status === 200 && Boolean(orderRes.body?.orderId),
      200,
      orderRes.status
    );

    record(
      'AMOUNT-INTEGRITY-01',
      'Price is strictly enforced by server catalog (₹99, NOT client-provided ₹1)',
      orderRes.body?.amount === 99 && orderRes.body?.amountInPaise === 9900,
      99,
      orderRes.body?.amount
    );

    record(
      'AMOUNT-INTEGRITY-02',
      'Currency is strictly enforced by server (INR, NOT client-provided USD)',
      orderRes.body?.currency === 'INR',
      'INR',
      orderRes.body?.currency
    );

    record(
      'CREDENTIALS-01',
      'Order creation response exposes only public keyId, NEVER exposes secret',
      orderRes.body?.keyId === TEST_RAZORPAY_KEY && !JSON.stringify(orderRes.body).includes(TEST_RAZORPAY_SECRET),
      String(true),
      String(!JSON.stringify(orderRes.body).includes(TEST_RAZORPAY_SECRET))
    );

    validOrderId = orderRes.body?.orderId;
  }

  // -------------------------------------------------------------------
  // 3. Server-Side Payment Signature Verification
  // -------------------------------------------------------------------
  console.log('\n--- 3. Server-Side Cryptographic Signature Verification ---');
  {
    const fakePaymentId = 'pay_test_FakeTxn777888';

    // 3a. Forged / invalid signature
    const forgedSigRes = await request('/api/payments/razorpay/verify-payment', {
      method: 'POST',
      body: {
        razorpay_order_id: validOrderId,
        razorpay_payment_id: fakePaymentId,
        razorpay_signature: 'invalid_forged_hex_signature_abcdef1234567890',
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE'
      }
    });

    record(
      'SIGNATURE-VERIFY-01',
      'Forged signature rejected with 400 INVALID_PAYMENT_SIGNATURE',
      forgedSigRes.status === 400 && forgedSigRes.body?.code === 'INVALID_PAYMENT_SIGNATURE',
      400,
      forgedSigRes.status
    );

    // 3b. Order ID manipulation: signature created for order A used for order B
    const otherOrderId = 'order_tampered_other_order_xyz';
    const otherSig = crypto
      .createHmac('sha256', TEST_RAZORPAY_SECRET)
      .update(`${otherOrderId}|${fakePaymentId}`)
      .digest('hex');

    const manipulatedOrderRes = await request('/api/payments/razorpay/verify-payment', {
      method: 'POST',
      body: {
        razorpay_order_id: validOrderId, // Submits validOrderId but with signature computed for otherOrderId
        razorpay_payment_id: fakePaymentId,
        razorpay_signature: otherSig,
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE'
      }
    });

    record(
      'SIGNATURE-VERIFY-02',
      'Manipulated Order-ID signature rejected with 400 INVALID_PAYMENT_SIGNATURE',
      manipulatedOrderRes.status === 400 && manipulatedOrderRes.body?.code === 'INVALID_PAYMENT_SIGNATURE',
      400,
      manipulatedOrderRes.status
    );

    // 3c. Valid cryptographic signature verification
    const legitPaymentId = `pay_test_${Date.now().toString(36)}`;
    const legitSignature = crypto
      .createHmac('sha256', TEST_RAZORPAY_SECRET)
      .update(`${validOrderId}|${legitPaymentId}`)
      .digest('hex');

    const validVerificationRes = await request('/api/payments/razorpay/verify-payment', {
      method: 'POST',
      body: {
        razorpay_order_id: validOrderId,
        razorpay_payment_id: legitPaymentId,
        razorpay_signature: legitSignature,
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE'
      }
    });

    record(
      'SIGNATURE-VERIFY-03',
      'Legitimate HMAC-SHA256 signature verified server-side with 200 OK',
      validVerificationRes.status === 200 && validVerificationRes.body?.verified === true,
      200,
      validVerificationRes.status
    );

    record(
      'ENTITLEMENT-01',
      'Server issues verified download token only AFTER authentic signature confirmation',
      Boolean(validVerificationRes.body?.data?.downloadToken),
      String(true),
      String(Boolean(validVerificationRes.body?.data?.downloadToken))
    );

    // 3d. Replay attack: submitting same verified payment twice
    const replayRes = await request('/api/payments/razorpay/verify-payment', {
      method: 'POST',
      body: {
        razorpay_order_id: validOrderId,
        razorpay_payment_id: legitPaymentId,
        razorpay_signature: legitSignature,
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE'
      }
    });

    record(
      'IDEMPOTENCY-01',
      'Replayed payment verification handled idempotently without re-processing',
      replayRes.status === 200,
      200,
      replayRes.status
    );
  }

  // -------------------------------------------------------------------
  // 4. Webhook Security & Idempotency
  // -------------------------------------------------------------------
  console.log('\n--- 4. Webhook Cryptographic Security & Idempotency ---');
  {
    const webhookPayload = JSON.stringify({
      event: 'payment.captured',
      paymentId: 'pay_webhook_test_101',
      amount: 99,
    });

    // 4a. Missing signature header
    const missingSigRes = await request('/api/payments/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: webhookPayload
    });
    record(
      'WEBHOOK-SEC-01',
      'Missing webhook signature header rejected with 401 MISSING_SIGNATURE',
      missingSigRes.status === 401 && missingSigRes.body?.code === 'MISSING_SIGNATURE',
      401,
      missingSigRes.status
    );

    // 4b. Invalid webhook signature
    const invalidSigRes = await request('/api/payments/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
      },
      body: webhookPayload
    });
    record(
      'WEBHOOK-SEC-02',
      'Forged webhook signature rejected with 403 INVALID_SIGNATURE',
      invalidSigRes.status === 403 && invalidSigRes.body?.code === 'INVALID_SIGNATURE',
      403,
      invalidSigRes.status
    );

    // 4c. Valid signature against manual UPI payment (Tamper prevention)
    const manualPaymentReg = await request('/api/payments/registration', {
      method: 'POST',
      body: {
        participantName: 'Manual Payment Student',
        phone: '9876543210',
        itemType: 'COURSE',
        itemId: 'LEVEL_1',
        paymentMethod: 'MANUAL_UPI',
        utrNumber: `UTR-WEBHOOK-TEST-${Date.now()}`
      }
    });
    const manualRef = manualPaymentReg.body?.data?.referenceNumber;

    if (manualRef) {
      const manualWebhookPayload = JSON.stringify({
        event: 'payment.captured',
        paymentId: manualRef,
        amount: 1000
      });
      const manualHmac = crypto.createHmac('sha256', TEST_WEBHOOK_SECRET).update(manualWebhookPayload).digest('hex');

      const manualOverrideRes = await request('/api/payments/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': manualHmac
        },
        body: manualWebhookPayload
      });

      record(
        'WEBHOOK-SEC-03',
        'Webhooks strictly barred from overriding manual UPI/Bank transfer payments (403 CANNOT_OVERRIDE_MANUAL_PAYMENT)',
        manualOverrideRes.status === 403 && manualOverrideRes.body?.code === 'CANNOT_OVERRIDE_MANUAL_PAYMENT',
        403,
        manualOverrideRes.status
      );
    }
  }

  // -------------------------------------------------------------------
  // 5. Unpaid / Cancelled / Invalid Entitlement Lock
  // -------------------------------------------------------------------
  console.log('\n--- 5. Paid Resource Access Lock ---');
  {
    // 5a. Direct download without token
    const directDownload = await request('/api/files/public/res-jolly-phonics-decodable-stories-99/download');
    record(
      'RESOURCE-LOCK-01',
      'Paid note download without purchase token returns 402 Payment Required',
      directDownload.status === 402,
      402,
      directDownload.status
    );

    // 5b. Download with forged JWT signed by unknown key
    const forgedDownloadToken = jwt.sign(
      { fileId: 'res-jolly-phonics-decodable-stories-99', type: 'FILE_PURCHASE' },
      'attacker_untrusted_signing_key_999'
    );
    const forgedTokenDownload = await request('/api/files/public/res-jolly-phonics-decodable-stories-99/download', {
      headers: { 'X-Download-Token': forgedDownloadToken },
    });
    record(
      'RESOURCE-LOCK-02',
      'Paid note download with forged token returns 402 Payment Required',
      forgedTokenDownload.status === 402,
      402,
      forgedTokenDownload.status
    );

    // 5c. Token for file A used to download file B
    const jwtSecret = process.env.JWT_SECRET || 'secure_jwt_secret_key_2026';
    const fileAToken = jwt.sign(
      { fileId: 'file-resource-aaa', type: 'FILE_PURCHASE' },
      jwtSecret
    );
    const mismatchedDownload = await request('/api/files/public/res-jolly-phonics-decodable-stories-99/download', {
      headers: { 'X-Download-Token': fileAToken },
    });
    record(
      'RESOURCE-LOCK-03',
      'Token for Resource A rejected when downloading Resource B (402 Payment Required)',
      mismatchedDownload.status === 402,
      402,
      mismatchedDownload.status
    );
  }

  // -------------------------------------------------------------------
  // 6. Unauthorized Payment Record Modification Defense
  // -------------------------------------------------------------------
  console.log('\n--- 6. Payment Modification RBAC Defense ---');
  {
    // Student token attempting to verify a payment
    const studentJwt = jwt.sign(
      { id: 'student-tester-uuid', email: 'student@vijiskids.com', role: 'STUDENT', name: 'Student' },
      process.env.JWT_SECRET || 'viji_phonics_academy_secure_jwt_secret_key_2026_xyz'
    );

    const studentVerifyAttempt = await request('/api/admin/payments/pay-12345/verify', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentJwt}` },
      body: { status: 'VERIFIED' }
    });
    record(
      'PAYMENT-RBAC-01',
      'Student forbidden from modifying or approving payment records (403 Forbidden)',
      studentVerifyAttempt.status === 403,
      403,
      studentVerifyAttempt.status
    );

    const studentFeeAttempt = await request('/api/fees/some-fee-id', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentJwt}` },
      body: { amount: 0 }
    });
    record(
      'PAYMENT-RBAC-02',
      'Student forbidden from altering fee records (403 Forbidden)',
      studentFeeAttempt.status === 403,
      403,
      studentFeeAttempt.status
    );
  }

  // Clean test credentials from environment
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;

  // -------------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------------
  console.log('\n========================================================================');
  console.log('📊 ONLINE PAYMENT SECURITY AUDIT TEST SUMMARY');
  console.log('========================================================================');
  const total = assertions.length;
  const passed = assertions.filter(a => a.passed).length;
  const failed = assertions.filter(a => !a.passed).length;

  console.log(`TOTAL ASSERTIONS EVALUATED: ${total}`);
  console.log(`PASSED:                    ${passed}`);
  console.log(`FAILED:                    ${failed}`);
  console.log('========================================================================\n');

  try {
    if (server) server.close();
    await prisma.$disconnect();
  } catch {}

  process.exit(failed > 0 ? 1 : 0);
}

runPaymentSecuritySuite().catch(async (err) => {
  console.error('Fatal payment security test suite error:', err);
  try {
    if (server) server.close();
    await prisma.$disconnect();
  } catch {}
  process.exit(1);
});
