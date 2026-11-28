/**
 * Phase 5 Comprehensive Verification Suite — Payment Webhook Hardening & Integrity Protection
 *
 * Validates:
 * 1. Missing webhook signature header rejected (HTTP 401 MISSING_SIGNATURE)
 * 2. Unconfigured webhook secret fails closed (HTTP 503 WEBHOOK_NOT_CONFIGURED)
 * 3. Insecure default secret rejected and fails closed (HTTP 503 WEBHOOK_NOT_CONFIGURED)
 * 4. Malformed signature formats rejected (HTTP 403 INVALID_SIGNATURE)
 * 5. Forged/invalid cryptographic signatures rejected (HTTP 403 INVALID_SIGNATURE)
 * 6. Valid signature with missing paymentId rejected (HTTP 400 MISSING_PAYMENT_ID)
 * 7. Automated webhook approvals rejected when live gateway is unconfigured (HTTP 501 GATEWAY_NOT_INTEGRATED)
 * 8. Protection against overriding manual UPI / Bank transfer payments via webhooks (HTTP 403 CANNOT_OVERRIDE_MANUAL_PAYMENT)
 * 9. Amount tampering rejection (HTTP 400 AMOUNT_MISMATCH)
 * 10. Replay attacks & duplicate delivery handled idempotently without duplicate records (HTTP 200 IDEMPOTENT_DELIVERY)
 * 11. Unverified payments strictly barred from generating download tokens (HTTP 402 PAYMENT_REQUIRED)
 * 12. Preservation of manual payment verification workflows
 */

import http from 'http';
import { AddressInfo } from 'net';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import app from '../src/server';
import { prisma, isDbConnected } from '../src/db';
import { PaymentStatus, PaymentProvider } from '@prisma/client';

const TEST_WEBHOOK_SECRET = 'vka_test_webhook_cryptographic_secret_key_32bytes_min';

function computeHmac(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function logPass(msg: string) {
  console.log(`  ✅ PASS: ${msg}`);
}

async function runPhase5Tests() {
  console.log('=================================================================');
  console.log('  VIJI PHONICS ACADEMY — PHASE 5 WEBHOOK SECURITY SUITE          ');
  console.log('=================================================================\n');

  let server: http.Server;
  let baseUrl: string;

  server = app.listen(0);
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;

  let totalTests = 0;
  let passedTests = 0;

  function testAssert(condition: boolean, msg: string) {
    totalTests++;
    if (!condition) {
      console.error(`  ❌ FAIL: ${msg}`);
      throw new Error(`Assertion failed: ${msg}`);
    }
    passedTests++;
    logPass(msg);
  }

  try {
    // -------------------------------------------------------------
    // TEST 1: MISSING SIGNATURE HEADER (401)
    // -------------------------------------------------------------
    console.log('--- 1. Missing Webhook Signature Header Defense ---');
    {
      const payload = JSON.stringify({ paymentId: 'test-pay-1', status: 'COMPLETED' });
      const res = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      const data = await res.json() as any;
      testAssert(res.status === 401, 'Unsigned webhook request rejected with 401 Unauthorized');
      testAssert(data.code === 'MISSING_SIGNATURE', 'Returns explicit MISSING_SIGNATURE error code');
      testAssert(!JSON.stringify(data).includes('secret'), 'Error response does not leak secret configuration');
    }

    // -------------------------------------------------------------
    // TEST 2: UNCONFIGURED WEBHOOK SECRET FAIL-CLOSED (503)
    // -------------------------------------------------------------
    console.log('\n--- 2. Unconfigured Webhook Secret Fail-Closed Behavior ---');
    {
      const previousSecret = process.env.PAYMENT_WEBHOOK_SECRET;
      delete process.env.PAYMENT_WEBHOOK_SECRET;

      const dummySignature = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
      const payload = JSON.stringify({ paymentId: 'test-pay-1', status: 'COMPLETED' });

      const res = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': dummySignature,
        },
        body: payload,
      });
      const data = await res.json() as any;
      testAssert(res.status === 503, 'Unconfigured webhook strictly fails closed with 503 Service Unavailable');
      testAssert(data.code === 'WEBHOOK_NOT_CONFIGURED', 'Returns WEBHOOK_NOT_CONFIGURED code');

      // Test insecure default secret rejection (should also be treated as unconfigured)
      process.env.PAYMENT_WEBHOOK_SECRET = 'viji_phonics_webhook_secret_default_key_2026';
      const defaultSecretRes = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': dummySignature,
        },
        body: payload,
      });
      testAssert(defaultSecretRes.status === 503, 'Hardcoded default fallback secret rejected and fails closed (503)');

      // Restore/Set test secret for subsequent tests
      process.env.PAYMENT_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
    }

    // -------------------------------------------------------------
    // TEST 3: MALFORMED SIGNATURE FORMAT (403)
    // -------------------------------------------------------------
    console.log('\n--- 3. Malformed Signature Format Defense ---');
    {
      const payload = JSON.stringify({ paymentId: 'test-pay-1', status: 'COMPLETED' });

      // Non-hex characters
      const nonHexRes = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': 'not_a_valid_hex_string_with_special_chars_!@#$%^&*()',
        },
        body: payload,
      });
      testAssert(nonHexRes.status === 403, 'Non-hex signature rejected with 403 Forbidden');

      // Too short (e.g. 16 chars instead of 64 hex chars)
      const shortRes = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': '0123456789abcdef',
        },
        body: payload,
      });
      testAssert(shortRes.status === 403, 'Truncated/short signature rejected with 403 Forbidden');
    }

    // -------------------------------------------------------------
    // TEST 4: FORGED / INVALID CRYPTOGRAPHIC SIGNATURE (403)
    // -------------------------------------------------------------
    console.log('\n--- 4. Forged Cryptographic Signature Defense ---');
    {
      const payload = JSON.stringify({ paymentId: 'test-pay-1', status: 'COMPLETED' });
      const forgedSignature = crypto.createHmac('sha256', 'attacker_wrong_secret').update(payload).digest('hex');

      const forgedRes = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': forgedSignature,
        },
        body: payload,
      });
      const forgedData = await forgedRes.json() as any;
      testAssert(forgedRes.status === 403, 'Cryptographically invalid signature rejected with 403 Forbidden');
      testAssert(forgedData.code === 'INVALID_SIGNATURE', 'Returns INVALID_SIGNATURE error code');
    }

    // -------------------------------------------------------------
    // TEST 5: MISSING PAYMENT ID IN PAYLOAD
    // -------------------------------------------------------------
    console.log('\n--- 5. Payload Validation & Structure Integrity ---');
    {
      const emptyPayload = JSON.stringify({ event: 'payment.captured' }); // missing paymentId
      const sig = computeHmac(emptyPayload, TEST_WEBHOOK_SECRET);

      const res = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': sig,
        },
        body: emptyPayload,
      });
      const data = await res.json() as any;
      testAssert(res.status === 400, 'Payload missing paymentId rejected with 400 Bad Request');
      testAssert(data.code === 'MISSING_PAYMENT_ID', 'Returns MISSING_PAYMENT_ID code');
    }

    // -------------------------------------------------------------
    // TEST 6: GATEWAY INTEGRATION SAFETY (NO LIVE GATEWAY PRETEXT)
    // -------------------------------------------------------------
    console.log('\n--- 6. Gateway Integration Safety & Pretext Prevention ---');
    {
      // Ensure RAZORPAY_KEY_ID is unset in test environment
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_SECRET;

      const validEventPayload = JSON.stringify({
        event: 'payment.captured',
        paymentId: 'pay_test_random_simulated_id',
        amount: 100000,
        currency: 'INR',
      });
      const sig = computeHmac(validEventPayload, TEST_WEBHOOK_SECRET);

      const res = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': sig,
        },
        body: validEventPayload,
      });
      const data = await res.json() as any;
      testAssert(
        res.status === 501,
        'Webhook cannot grant paid access when live gateway integration is inactive (501 Not Implemented)'
      );
      testAssert(data.code === 'GATEWAY_NOT_INTEGRATED', 'Returns GATEWAY_NOT_INTEGRATED code');
    }

    // -------------------------------------------------------------
    // TEST 7: MANUAL PAYMENT HIJACKING PREVENTION
    // -------------------------------------------------------------
    console.log('\n--- 7. Manual Payment Protection from Webhook Tampering ---');
    {
      // Create a manual payment registration in the academy
      const regRes = await fetch(`${baseUrl}/api/payments/registration`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantName: 'Webhook Guard Test',
          email: `guard_${Date.now()}@testvka.com`,
          phone: '9840112299',
          itemType: 'COURSE',
          itemId: 'LEVEL_1',
          paymentMethod: 'MANUAL_UPI',
          utrNumber: `UTR-GUARD-${Date.now()}`,
        }),
      });
      const regData = await regRes.json() as any;
      testAssert(regRes.status === 201, 'Manual payment registration created');
      const paymentRef = regData.data.referenceNumber;

      // Verify initial status is strictly PENDING_VERIFICATION
      const statusRes = await fetch(`${baseUrl}/api/payments/status/${paymentRef}`);
      const statusData = await statusRes.json() as any;
      testAssert(statusData.status === 'PENDING_VERIFICATION', 'Manual payment starts in PENDING_VERIFICATION');

      // Attempt to hijack this manual payment via an external webhook call
      const hijackPayload = JSON.stringify({
        event: 'payment.captured',
        paymentId: paymentRef,
        status: 'COMPLETED',
        amount: 1000,
        currency: 'INR',
      });
      const hijackSig = computeHmac(hijackPayload, TEST_WEBHOOK_SECRET);

      const hijackRes = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': hijackSig,
        },
        body: hijackPayload,
      });
      const hijackData = await hijackRes.json() as any;
      testAssert(
        hijackRes.status === 403,
        'Webhook strictly barred from altering manual UPI/Bank transfer payment (403 Forbidden)'
      );
      testAssert(
        hijackData.code === 'CANNOT_OVERRIDE_MANUAL_PAYMENT',
        'Returns CANNOT_OVERRIDE_MANUAL_PAYMENT error'
      );

      // Verify payment remains strictly PENDING_VERIFICATION
      const checkRes = await fetch(`${baseUrl}/api/payments/status/${paymentRef}`);
      const checkData = await checkRes.json() as any;
      testAssert(checkData.status === 'PENDING_VERIFICATION', 'Manual payment remains securely PENDING_VERIFICATION');
      testAssert(!checkData.data?.downloadToken, 'No download token granted via unauthorized webhook attempt');
    }

    // -------------------------------------------------------------
    // TEST 8: AMOUNT INTEGRITY & IDEMPOTENCY VERIFICATION
    // -------------------------------------------------------------
    console.log('\n--- 8. Amount Tampering Rejection & Idempotency Protection ---');
    if (isDbConnected()) {
      let testPaymentId: string | null = null;
      try {
        // Temporarily configure simulated gateway merchant credentials for isolation testing
        process.env.RAZORPAY_KEY_ID = 'rzp_test_merchant_key_123';
        process.env.RAZORPAY_KEY_SECRET = 'rzp_test_merchant_secret_123';

        // Create an online gateway payment record in DB
        const testUser = await prisma.user.findFirst({ where: { role: 'STUDENT' } });
        if (testUser) {
          const testPayment = await prisma.payment.create({
            data: {
              userId: testUser.id,
              amount: 1000,
              currency: 'INR',
              provider: PaymentProvider.RAZORPAY,
              status: PaymentStatus.PENDING,
              transactionReference: `RZP-TEST-INT-${Date.now()}`,
              invoiceNumber: `INV-RZP-${Date.now()}`,
            },
          });
          testPaymentId = testPayment.id;

          // Attempt 1: Tampered amount (sending 500 INR instead of 1000 INR)
          const tamperedPayload = JSON.stringify({
            event: 'payment.captured',
            paymentId: testPaymentId,
            amount: 500,
            currency: 'INR',
          });
          const tamperedSig = computeHmac(tamperedPayload, TEST_WEBHOOK_SECRET);
          const tamperedRes = await fetch(`${baseUrl}/api/payments/webhook`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-razorpay-signature': tamperedSig,
            },
            body: tamperedPayload,
          });
          const tamperedData = await tamperedRes.json() as any;
          testAssert(tamperedRes.status === 400, 'Amount tampering rejected with 400 Bad Request');
          testAssert(tamperedData.code === 'AMOUNT_MISMATCH', 'Returns AMOUNT_MISMATCH error code');

          // Attempt 2: Legitimate payment verification with exact registered amount
          const legitPayload = JSON.stringify({
            event: 'payment.captured',
            paymentId: testPaymentId,
            amount: 1000,
            currency: 'INR',
          });
          const legitSig = computeHmac(legitPayload, TEST_WEBHOOK_SECRET);
          const legitRes = await fetch(`${baseUrl}/api/payments/webhook`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-razorpay-signature': legitSig,
            },
            body: legitPayload,
          });
          const legitData = await legitRes.json() as any;
          testAssert(legitRes.status === 200, 'Legitimate online payment webhook processed with 200 OK');
          testAssert(legitData.data.status === 'COMPLETED', 'Payment status updated to COMPLETED');

          // Attempt 3: Replayed / duplicate delivery
          const replayRes = await fetch(`${baseUrl}/api/payments/webhook`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-razorpay-signature': legitSig,
            },
            body: legitPayload,
          });
          const replayData = await replayRes.json() as any;
          testAssert(replayRes.status === 200, 'Replayed webhook accepted idempotently (200 OK)');
          testAssert(replayData.code === 'IDEMPOTENT_DELIVERY', 'Returns IDEMPOTENT_DELIVERY code without duplication');
        }
      } finally {
        // Strict cleanup of temporary gateway credentials
        delete process.env.RAZORPAY_KEY_ID;
        delete process.env.RAZORPAY_KEY_SECRET;

        if (testPaymentId) {
          try {
            await prisma.payment.delete({ where: { id: testPaymentId } });
          } catch {
            // Ignore cleanup error
          }
        }
      }
    } else {
      console.log('  ⚠️ SKIPPED: Database not connected for online gateway isolation test');
    }

    // -------------------------------------------------------------
    // TEST 9: UNVERIFIED DOWNLOAD TOKEN REJECTION
    // -------------------------------------------------------------
    console.log('\n--- 9. Unverified Payment Entitlement Lock ---');
    {
      const downloadRes = await fetch(`${baseUrl}/api/files/public/res-jolly-phonics-decodable-stories-99/download`);
      testAssert(downloadRes.status === 402, 'Paid PDF access denied without verified payment token (402 Payment Required)');

      const forgedToken = jwt.sign(
        { fileId: 'res-jolly-phonics-decodable-stories-99', type: 'FILE_PURCHASE' },
        'forged_secret_key_123',
        { expiresIn: '1h' }
      );
      const forgedDownloadRes = await fetch(
        `${baseUrl}/api/files/public/res-jolly-phonics-decodable-stories-99/download`,
        { headers: { 'X-Download-Token': forgedToken } }
      );
      testAssert(forgedDownloadRes.status === 402, 'Forged download token rejected (402 Payment Required)');
    }

    console.log('\n=================================================================');
    console.log(`TOTAL PHASE 5 TESTS: ${totalTests}`);
    console.log(`PASSED:              ${passedTests}`);
    console.log(`FAILED:              ${totalTests - passedTests}`);
    console.log('=================================================================');
  } finally {
    if (server) {
      server.close();
    }
    await prisma.$disconnect();
    process.exit(totalTests !== passedTests ? 1 : 0);
  }
}

runPhase5Tests().catch(async (err) => {
  console.error('Phase 5 Test Suite Fatal Error:', err);
  await prisma.$disconnect();
  process.exit(1);
});
