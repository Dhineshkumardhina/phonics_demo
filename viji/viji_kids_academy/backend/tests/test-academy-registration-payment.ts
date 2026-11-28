process.env.NODE_ENV = 'test';
import http from 'http';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { prisma } from '../src/db';
import { devFallbackStore } from '../src/utils/devFallbackStore';
import { ACADEMY_PAYMENT_CONFIG } from '../src/routes/payment.routes';

let server: http.Server;
let baseUrl: string;

let testsPassed = 0;
let testsFailed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    testsPassed++;
    console.log(`  ✅ PASS: ${testName}`);
  } else {
    testsFailed++;
    console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'secure_jwt_secret_key_2026';

// Helper to create test tokens
function createToken(role: string, id: string = 'test-user-id', name: string = 'Test User') {
  return jwt.sign({ id, role, email: `${role.toLowerCase()}@test.com`, name }, JWT_SECRET, { expiresIn: '1h' });
}

const adminToken = createToken('ADMIN', 'admin-user-id', 'Senior Administrator');
const studentToken = createToken('STUDENT', 'student-user-id', 'Student User');

async function runTests() {
  console.log('\n===============================================================');
  console.log('🧪 VIJIS KIDS ACADEMY — REGISTRATION & PAYMENT TEST SUITE');
  console.log('===============================================================\n');

  // Start test server
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as any;
      baseUrl = `http://localhost:${addr.port}`;
      resolve();
    });
  });

  try {
    // -------------------------------------------------------------
    // TEST 1: ACADEMY PAYMENT CONFIGURATION VERIFICATION
    // -------------------------------------------------------------
    console.log('\n--- 1. Academy Registration & Payment Details Verification ---');
    const configRes = await fetch(`${baseUrl}/api/payments/config`);
    const configData = await configRes.json();

    assert(configRes.status === 200, 'GET /api/payments/config returns 200 OK');
    assert(configData.data.academyName === 'Vijis Kids Academy', 'Academy Name matches "Vijis Kids Academy"');
    assert(configData.data.upi.mobile === '7094736395', 'UPI Mobile matches 7094736395');
    assert(configData.data.upi.upiId === 'srsraju1997@oksbi', 'UPI ID matches srsraju1997@oksbi');
    assert(configData.data.bankTransfer.accountName === 'Sivambiga Raju', 'Bank Account Name matches Sivambiga Raju');
    assert(configData.data.bankTransfer.accountNumber === '38716292422', 'Bank Account Number matches 38716292422');
    assert(configData.data.bankTransfer.ifscCode === 'SBIN0071004', 'Bank IFSC Code matches SBIN0071004');
    assert(configData.data.bankTransfer.bankName.includes('State Bank of India'), 'Bank Name matches State Bank of India (SBI)');
    assert(configData.data.whatsappContact === '918220853392', 'Academy WhatsApp Contact configured correctly');

    // -------------------------------------------------------------
    // TEST A: SIMULATED GATEWAY BYPASS REJECTION
    // -------------------------------------------------------------
    console.log('\n--- 2. Test A: Simulated Gateway Bypass Attempt (ONLINE_GATEWAY Rejection) ---');
    const gatewayAttempt = await fetch(`${baseUrl}/api/payments/registration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Bypass Attempter',
        email: 'bypass@example.com',
        phone: '9876543210',
        itemType: 'NOTE',
        itemId: 'res-jolly-phonics-decodable-stories-99',
        paymentMethod: 'ONLINE_GATEWAY',
        gatewayTransactionId: 'GW-RAZORPAY-FAKE-101'
      })
    });
    const gatewayData = await gatewayAttempt.json();
    assert(gatewayAttempt.status === 400, 'Simulated gateway checkout request is rejected with 400 Bad Request');
    assert(gatewayData.code === 'PAYMENT_METHOD_UNAVAILABLE', 'Returns PAYMENT_METHOD_UNAVAILABLE error code');
    assert(!gatewayData.data?.downloadToken, 'No purchase/download token is issued for online gateway request');
    assert(gatewayData.status !== 'VERIFIED', 'No payment is marked VERIFIED');

    // -------------------------------------------------------------
    // TEST B: FRONTEND BYPASS & TAMPERING ATTEMPT
    // -------------------------------------------------------------
    console.log('\n--- 3. Test B: Frontend Bypass & Request Tampering Protection ---');
    const testTamperUtr = `TAMPER-UTR-${Date.now()}`;
    const tamperAttempt = await fetch(`${baseUrl}/api/payments/registration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Tamper Attempter',
        phone: '9876543210',
        itemType: 'NOTE',
        itemId: 'res-jolly-phonics-decodable-stories-99',
        paymentMethod: 'MANUAL_UPI',
        utrNumber: testTamperUtr,
        status: 'VERIFIED', // Attacker attempts to forge successful verified status
        amount: 1, // Attacker attempts to forge price of ₹1 instead of ₹99
      })
    });
    const tamperData = await tamperAttempt.json();
    assert(tamperAttempt.status === 201, 'Tampered registration request accepted for verification with 201 Created');
    assert(tamperData.data.amount === 99, 'Server enforced true catalog price (₹99), ignoring client forged amount (₹1)');
    assert(tamperData.status === 'PENDING_VERIFICATION', 'Client forged status is ignored; payment starts strictly in PENDING_VERIFICATION');
    assert(!tamperData.data.downloadToken, 'No download token is granted based on client-provided status');

    // -------------------------------------------------------------
    // TEST 4: MANUAL UPI PAYMENT SUBMISSION & UTR RECORDING
    // -------------------------------------------------------------
    console.log('\n--- 4. Manual UPI Payment Submission ---');
    const testUpiUtr = `UPI${Date.now()}`;
    const upiRes = await fetch(`${baseUrl}/api/payments/registration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Kavitha Ramachandran',
        email: 'kavitha@example.com',
        phone: '9840123456',
        itemType: 'WORKSHOP',
        itemId: 'ADULT_PHONICS',
        paymentMethod: 'MANUAL_UPI',
        utrNumber: testUpiUtr,
      })
    });
    const upiData = await upiRes.json();
    assert(upiRes.status === 201, 'Manual UPI submission accepted with 201 Created');
    assert(upiData.status === 'PENDING_VERIFICATION', 'Manual UPI payment status is PENDING_VERIFICATION');
    assert(upiData.data.amount === 5500, 'Calculated correct masterclass fee of ₹5,500');
    assert(upiData.data.utrNumber === testUpiUtr, 'Stored UTR reference correctly');
    assert(upiData.message.includes('Your payment details have been submitted and are awaiting verification'), 'Displays required Phase 6 pending verification message');
    assert(!upiData.data.downloadToken, 'Access token is NOT granted while payment is pending verification');

    // -------------------------------------------------------------
    // TEST 5: MANUAL BANK TRANSFER SUBMISSION
    // -------------------------------------------------------------
    console.log('\n--- 5. Manual Bank Transfer Submission ---');
    const testBankUtr = `SBI${Date.now()}`;
    const bankRes = await fetch(`${baseUrl}/api/payments/registration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Deepak Nathan',
        email: 'deepak@example.com',
        phone: '9791012345',
        itemType: 'COURSE',
        itemId: 'LEVEL_1',
        paymentMethod: 'MANUAL_BANK',
        utrNumber: testBankUtr,
      })
    });
    const bankData = await bankRes.json();
    assert(bankRes.status === 201, 'Bank transfer submission accepted with 201 Created');
    assert(bankData.status === 'PENDING_VERIFICATION', 'Bank transfer status is PENDING_VERIFICATION');
    assert(bankData.data.utrNumber === testBankUtr, 'Stored Bank transfer UTR reference');

    // -------------------------------------------------------------
    // TEST 6: DUPLICATE UTR PROTECTION
    // -------------------------------------------------------------
    console.log('\n--- 6. Duplicate Payment Reference / UTR Protection ---');
    const dupRes = await fetch(`${baseUrl}/api/payments/registration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Duplicate Attempter',
        phone: '9840123456',
        itemType: 'WORKSHOP',
        itemId: 'ADULT_PHONICS',
        paymentMethod: 'MANUAL_UPI',
        utrNumber: testUpiUtr, // Re-submitting same UTR
      })
    });
    assert(dupRes.status === 409, 'Rejects duplicate UTR submission with 409 Conflict');

    // -------------------------------------------------------------
    // TEST 7: PAYMENT SCREENSHOT UPLOAD VALIDATION
    // -------------------------------------------------------------
    console.log('\n--- 7. Payment Proof Screenshot Upload Validation ---');
    // Test uploading valid PNG screenshot buffer
    const pngHeader = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00]);
    const boundary = '----WebKitFormBoundaryTest1234';
    const formBody = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="receipt.png"\r\nContent-Type: image/png\r\n\r\n`),
      pngHeader,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);

    const uploadRes = await fetch(`${baseUrl}/api/payments/proof-upload`, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      body: formBody
    });
    const uploadData = await uploadRes.json();
    assert(uploadRes.status === 200, 'Valid PNG receipt uploaded successfully');
    assert(!!uploadData.data?.proofUrl, 'Returns secured proof URL for attachment');

    // Test rejection of dangerous executable or script file disguised as receipt
    const dangerousBody = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="malware.exe"\r\nContent-Type: application/x-msdownload\r\n\r\nMZtestbinary\r\n--${boundary}--\r\n`)
    ]);
    const badUploadRes = await fetch(`${baseUrl}/api/payments/proof-upload`, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      body: dangerousBody
    });
    assert(badUploadRes.status === 400, 'Rejects dangerous non-image/non-pdf upload with 400 Bad Request');

    // -------------------------------------------------------------
    // TEST 8: ADMIN PAYMENT VERIFICATION & APPROVAL (PHASE 3)
    // -------------------------------------------------------------
    console.log('\n--- 8. Admin Payment Verification & Approval ---');
    // Create a pending manual note purchase
    const noteUtr = `NOTE-UTR-${Date.now()}`;
    const pendingNoteRes = await fetch(`${baseUrl}/api/payments/registration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Meera Krishnan',
        email: 'meera@example.com',
        phone: '9841122334',
        itemType: 'NOTE',
        itemId: 'res-jolly-phonics-decodable-stories-99',
        paymentMethod: 'MANUAL_UPI',
        utrNumber: noteUtr,
      })
    });
    const pendingNoteData = await pendingNoteRes.json();
    const submissionId = pendingNoteData.data.id;
    const trackingRef = pendingNoteData.data.referenceNumber;

    // Check status: before approval, note download must be locked
    const statusBefore = await fetch(`${baseUrl}/api/payments/status/${trackingRef}`);
    const statusBeforeData = await statusBefore.json();
    assert(statusBeforeData.status === 'PENDING_VERIFICATION', 'Status is PENDING_VERIFICATION before admin action');
    assert(!statusBeforeData.data.downloadToken, 'Download token is locked while pending');

    // Admin verifies and approves the payment
    const approveRes = await fetch(`${baseUrl}/api/admin/payments/${submissionId}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'VERIFIED' })
    });
    const approveData = await approveRes.json();
    assert(approveRes.status === 200, 'Admin successfully approves manual payment with 200 OK');
    assert(approveData.data.status === 'VERIFIED', 'Payment status updated to VERIFIED');
    assert(approveData.data.verifiedBy === 'Senior Administrator', 'Records verifying administrator identity in audit trail');
    assert(!!approveData.data.downloadToken, 'Unlocks signed download token upon admin verification');

    // Check status: after approval, participant receives verified message and unlocked download
    const statusAfter = await fetch(`${baseUrl}/api/payments/status/${trackingRef}`);
    const statusAfterData = await statusAfter.json();
    assert(statusAfterData.status === 'VERIFIED', 'Status check confirms payment is VERIFIED');
    assert(statusAfterData.message.includes('Thank you for choosing Vijis Kids Academy!'), 'Includes Phase 6 verified confirmation message');
    assert(!!statusAfterData.data.downloadToken, 'Download token now accessible to participant');

    // Test G (Part 2): Legitimate download with authorized admin-unlocked token
    const legitToken = approveData.data.downloadToken;
    const legitDownloadRes = await fetch(`${baseUrl}/api/files/public/res-jolly-phonics-decodable-stories-99/download`, {
      headers: { 'X-Download-Token': legitToken },
    });
    assert(legitDownloadRes.status === 200 || legitDownloadRes.status === 302, 'Legitimate paid PDF downloaded successfully with admin-verified token (200/302)');

    // -------------------------------------------------------------
    // TEST H: DUPLICATE VERIFICATION IDEMPOTENCY
    // -------------------------------------------------------------
    console.log('\n--- Test H: Duplicate Admin Verification Idempotency ---');
    const duplicateVerifyRes = await fetch(`${baseUrl}/api/admin/payments/${submissionId}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'VERIFIED' })
    });
    const duplicateVerifyData = await duplicateVerifyRes.json();
    assert(duplicateVerifyRes.status === 200, 'Duplicate admin verify request returns 200 OK');
    assert(duplicateVerifyData.data.status === 'VERIFIED', 'Payment status remains VERIFIED without duplicating');
    assert(duplicateVerifyData.data.downloadToken === legitToken, 'Reuses existing download token without side effects');

    // -------------------------------------------------------------
    // TEST I: PAYMENT WEBHOOK SAFETY
    // -------------------------------------------------------------
    console.log('\n--- Test I: Payment Webhook Safety ---');
    const unsignedWebhookRes = await fetch(`${baseUrl}/api/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: 'fake-gw-id', status: 'COMPLETED' })
    });
    assert(unsignedWebhookRes.status === 401 || unsignedWebhookRes.status === 503, 'Unsigned or unconfigured webhook rejected with 401/503');
    const invalidSignedWebhookRes = await fetch(`${baseUrl}/api/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': 'invalid_forged_hex_signature_999999'
      },
      body: JSON.stringify({ paymentId: 'fake-gw-id', status: 'COMPLETED' })
    });
    assert(invalidSignedWebhookRes.status === 403 || invalidSignedWebhookRes.status === 503, 'Invalid signature rejected with 403/503');

    // -------------------------------------------------------------
    // TEST 9: ADMIN PAYMENT REJECTION
    // -------------------------------------------------------------
    console.log('\n--- 9. Admin Payment Rejection with Audit Reason ---');
    const rejectUtr = `REJECT-UTR-${Date.now()}`;
    const toRejectRes = await fetch(`${baseUrl}/api/payments/registration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantName: 'Invalid Transfer User',
        phone: '9841122335',
        itemType: 'COURSE',
        itemId: 'LEVEL_2',
        paymentMethod: 'MANUAL_UPI',
        utrNumber: rejectUtr,
      })
    });
    const toRejectData = await toRejectRes.json();
    const rejectSubId = toRejectData.data.id;

    const rejectActionRes = await fetch(`${baseUrl}/api/admin/payments/${rejectSubId}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        status: 'REJECTED',
        reason: 'UTR number not found in SBI bank account credits'
      })
    });
    const rejectActionData = await rejectActionRes.json();
    assert(rejectActionRes.status === 200, 'Admin can reject invalid payment');
    assert(rejectActionData.data.status === 'REJECTED', 'Status updated to REJECTED');
    assert(rejectActionData.data.rejectionReason === 'UTR number not found in SBI bank account credits', 'Recorded rejection audit reason');

    // -------------------------------------------------------------
    // TEST 10: STUDENT CANNOT APPROVE PAYMENT (RBAC ENFORCEMENT)
    // -------------------------------------------------------------
    console.log('\n--- 10. Student Self-Approval Prevention (RBAC) ---');
    const studentTamperRes = await fetch(`${baseUrl}/api/admin/payments/${submissionId}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}` // Student attempting admin action!
      },
      body: JSON.stringify({ status: 'VERIFIED' })
    });
    assert(studentTamperRes.status === 403, 'Student is forbidden from verifying or approving payments (403 Forbidden)');

    const unauthTamperRes = await fetch(`${baseUrl}/api/admin/payments/${submissionId}/verify`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'VERIFIED' })
    });
    assert(unauthTamperRes.status === 401, 'Unauthenticated user is rejected (401 Unauthorized)');

    // -------------------------------------------------------------
    // TEST 11: ADMIN LISTING RESTRICTIONS (IDOR & DATA ISOLATION)
    // -------------------------------------------------------------
    console.log('\n--- 11. Admin Listing Data Protection ---');
    const studentListRes = await fetch(`${baseUrl}/api/admin/payments/list`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentListRes.status === 403, 'Student cannot list admin payment submissions queue (403 Forbidden)');

    const adminListRes = await fetch(`${baseUrl}/api/admin/payments/list`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminListData = await adminListRes.json();
    assert(adminListRes.status === 200, 'Authorized admin can access full verification queue');
    assert(Array.isArray(adminListData.data), 'Returns array of payment submissions');

    // -------------------------------------------------------------
    // TEST 12: PAID NOTES REMAIN LOCKED UNTIL VERIFIED
    // -------------------------------------------------------------
    console.log('\n--- 12. Paid Notes Access Control ---');
    // Download without token
    const lockedRes = await fetch(`${baseUrl}/api/files/public/res-jolly-phonics-decodable-stories-99/download`);
    assert(lockedRes.status === 402, 'Paid note download without token returns 402 Payment Required');

    // Download with forged/tampered token for different file
    const forgedToken = jwt.sign({ fileId: 'wrong-file-id' }, JWT_SECRET);
    const forgedRes = await fetch(`${baseUrl}/api/files/public/res-jolly-phonics-decodable-stories-99/download`, {
      headers: { 'X-Download-Token': forgedToken },
    });
    assert(forgedRes.status === 402, 'Paid note rejects token for different file ID (402 Payment Required)');

    // -------------------------------------------------------------
    // TEST 13: FREE NOTES CONTINUE TO WORK
    // -------------------------------------------------------------
    console.log('\n--- 13. Free Notes Accessible Without Payment ---');
    const freeRes = await fetch(`${baseUrl}/api/files/public/res-jolly-phonics-long-vowel-sounds/download`);
    assert(freeRes.status === 200 || freeRes.status === 302, 'Free study note downloads freely without payment (200/302)');

    // -------------------------------------------------------------
    // TEST 14: EXISTING LMS & AUTH HEALTH INTACT
    // -------------------------------------------------------------
    console.log('\n--- 14. Existing System Health & Compatibility ---');
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert(healthRes.status === 200, 'System /api/health endpoint intact');
    const healthData = await healthRes.json();
    assert(!('dbError' in healthData) && !('environment' in healthData), 'Health response omits internal diagnostics');

    const coursesRes = await fetch(`${baseUrl}/api/courses`);
    assert(coursesRes.status === 200, 'Courses API /api/courses intact');

    const filesRes = await fetch(`${baseUrl}/api/files/public`);
    assert(filesRes.status === 200, 'Public files catalog API /api/files/public intact');

    console.log('\n===============================================================');
    console.log(`TOTAL TESTS:  ${testsPassed + testsFailed}`);
    console.log(`PASSED:        ${testsPassed}`);
    console.log(`FAILED:        ${testsFailed}`);
    console.log('===============================================================\n');

    if (testsFailed > 0) {
      process.exit(1);
    }
  } finally {
    if (server) {
      server.close();
    }
    await prisma.$disconnect();
    process.exit(testsFailed > 0 ? 1 : 0);
  }
}

runTests().catch(async (err) => {
  console.error('Fatal test error:', err);
  if (server) server.close();
  await prisma.$disconnect();
  process.exit(1);
});
