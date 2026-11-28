import http from 'http';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { devFallbackStore } from '../src/utils/devFallbackStore';
import { PayUService } from '../src/services/payu.service';

async function runPaidMaterialPurchaseSecuritySuite() {
  console.log('\n========================================================================');
  console.log('🛡️  PAID STUDY-MATERIAL PURCHASE & DOWNLOAD SECURITY REGRESSION SUITE');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(title: string, condition: boolean, details?: string) {
    if (condition) {
      passed++;
      console.log(`  ✅ PASS: ${title}`);
    } else {
      failed++;
      console.error(`  ❌ FAIL: ${title} ${details ? `(${details})` : ''}`);
    }
  }

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const PAID_FILE_ID = 'res-jolly-phonics-decodable-stories-99';
  const FREE_FILE_ID = 'res-jolly-phonics-long-vowel-sounds';
  const JWT_SECRET = process.env.JWT_SECRET || 'secure_jwt_secret_key_2026';
  const PAYU_SALT = process.env.PAYU_MERCHANT_SALT || 'TEST_PAYU_SALT_SECRET';
  const PAYU_KEY = process.env.PAYU_MERCHANT_KEY || 'TEST_KEY';

  try {
    // -----------------------------------------------------------------------
    // TEST 1: Unpaid purchase attempt with no transaction reference
    // -----------------------------------------------------------------------
    console.log('Test 1: Unpaid purchase attempt with no transaction reference ...');
    const unpaidRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Unpaid Customer',
        buyerEmail: 'unpaid@example.com',
      }),
    });
    const unpaidData = await unpaidRes.json();

    assert('Unpaid purchase returns HTTP 402 Payment Required', unpaidRes.status === 402);
    assert('Unpaid purchase code is PAYMENT_REQUIRED', unpaidData.code === 'PAYMENT_REQUIRED');
    assert('Unpaid purchase does NOT issue downloadToken', unpaidData.data?.downloadToken === undefined);

    // -----------------------------------------------------------------------
    // TEST 2: Direct download of paid file without token
    // -----------------------------------------------------------------------
    console.log('\nTest 2: Direct download of paid file without token ...');
    const directRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/download`);
    const directData = await directRes.json();

    assert('Direct download without token returns HTTP 402', directRes.status === 402);
    assert('Direct download code is PAYMENT_REQUIRED', directData.code === 'PAYMENT_REQUIRED');

    // -----------------------------------------------------------------------
    // TEST 3: Download with fake / invalid token
    // -----------------------------------------------------------------------
    console.log('\nTest 3: Download with fake / forged token ...');
    const fakeTokenRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/download`, {
      headers: { 'X-Download-Token': 'fake_invalid_token_xyz' },
    });
    const fakeTokenData = await fakeTokenRes.json();

    assert('Download with fake token returns HTTP 402', fakeTokenRes.status === 402);
    assert('Download with fake token code is PAYMENT_REQUIRED', fakeTokenData.code === 'PAYMENT_REQUIRED');

    // -----------------------------------------------------------------------
    // TEST 4: Download with valid token signed for a different file (Item Mismatch)
    // -----------------------------------------------------------------------
    console.log('\nTest 4: Download with token signed for a different file ...');
    const crossToken = jwt.sign(
      { fileId: 'different-file-id-123', buyerEmail: 'test@example.com', type: 'FILE_PURCHASE' },
      JWT_SECRET,
      { expiresIn: '30d' }
    );
    const crossTokenRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/download`, {
      headers: { 'X-Download-Token': crossToken },
    });
    const crossTokenData = await crossTokenRes.json();

    assert('Download with token for another file returns HTTP 402', crossTokenRes.status === 402);
    assert('Cross-file token code is PAYMENT_REQUIRED', crossTokenData.code === 'PAYMENT_REQUIRED');

    const queryToken = jwt.sign(
      { fileId: PAID_FILE_ID, buyerEmail: 'test@example.com', type: 'FILE_PURCHASE' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const queryTokenRes = await fetch(
      `${baseUrl}/api/files/public/${PAID_FILE_ID}/download?token=${encodeURIComponent(queryToken)}`
    );
    assert('Download endpoint rejects bearer tokens supplied in the query string', queryTokenRes.status === 402);

    // -----------------------------------------------------------------------
    // TEST 5: Purchase with newly submitted UTR (pending verification)
    // -----------------------------------------------------------------------
    console.log('\nTest 5: Purchase with unrecorded UTR queues as pending verification ...');
    const newUtr = `UTR-NEW-${Date.now()}`;
    const newUtrRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Pending Parent',
        buyerEmail: 'pending.parent@example.com',
        buyerPhone: '9876543210',
        paymentMethod: 'UPI',
        transactionReference: newUtr,
      }),
    });
    const newUtrData = await newUtrRes.json();

    assert('Unverified UTR returns HTTP 402 Payment Required', newUtrRes.status === 402);
    assert('Unverified UTR returns code PAYMENT_PENDING_VERIFICATION', newUtrData.code === 'PAYMENT_PENDING_VERIFICATION');
    assert('Unverified UTR does NOT issue downloadToken', newUtrData.data?.downloadToken === undefined);
    assert('Unverified UTR status is PENDING_VERIFICATION', newUtrData.data?.status === 'PENDING_VERIFICATION');

    // -----------------------------------------------------------------------
    // TEST 6: Subsequent check on pending payment still rejects download
    // -----------------------------------------------------------------------
    console.log('\nTest 6: Repeated purchase request on pending payment is rejected ...');
    const repeatPendingRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Pending Parent',
        buyerEmail: 'pending.parent@example.com',
        transactionReference: newUtr,
      }),
    });
    const repeatPendingData = await repeatPendingRes.json();

    assert('Pending payment repeated request returns HTTP 402', repeatPendingRes.status === 402);
    assert('Pending payment repeated request code is PAYMENT_PENDING_VERIFICATION', repeatPendingData.code === 'PAYMENT_PENDING_VERIFICATION');
    assert('Pending payment does NOT issue downloadToken', repeatPendingData.data?.downloadToken === undefined);

    // -----------------------------------------------------------------------
    // TEST 7: Rejected manual payment is rejected
    // -----------------------------------------------------------------------
    console.log('\nTest 7: Purchase attempt with rejected payment reference ...');
    const rejectedRef = `UTR-REJ-${Date.now()}`;
    const rejectedSub = devFallbackStore.addPaymentSubmission({
      referenceNumber: `VKA-REJ-${Date.now()}`,
      participantName: 'Fraud Suspect',
      email: 'fraud@example.com',
      phone: '9876543210',
      itemType: 'NOTE',
      itemId: PAID_FILE_ID,
      itemTitle: 'Phonics Decodable Stories',
      amount: 99,
      paymentMethod: 'MANUAL_UPI',
      utrNumber: rejectedRef,
      status: 'REJECTED',
      rejectionReason: 'Invalid screenshot and fake UTR number',
    });

    const rejectedRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Fraud Suspect',
        buyerEmail: 'fraud@example.com',
        transactionReference: rejectedRef,
      }),
    });
    const rejectedData = await rejectedRes.json();

    assert('Purchase with rejected UTR returns HTTP 403 Forbidden', rejectedRes.status === 403);
    assert('Rejected purchase code is PAYMENT_REJECTED', rejectedData.code === 'PAYMENT_REJECTED');
    assert('Rejected purchase does NOT issue downloadToken', rejectedData.data?.downloadToken === undefined);

    // -----------------------------------------------------------------------
    // TEST 8: Revoked token rejection on download
    // -----------------------------------------------------------------------
    console.log('\nTest 8: Download token tied to rejected payment reference is blocked ...');
    const revokedToken = jwt.sign(
      {
        fileId: PAID_FILE_ID,
        buyerEmail: 'fraud@example.com',
        type: 'FILE_PURCHASE',
        txnRef: rejectedRef,
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );
    const revokedDownloadRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/download`, {
      headers: { 'X-Download-Token': revokedToken },
    });
    const revokedDownloadData = await revokedDownloadRes.json();

    assert('Download with revoked token returns HTTP 402', revokedDownloadRes.status === 402);
    assert('Revoked token code is PAYMENT_REQUIRED', revokedDownloadData.code === 'PAYMENT_REQUIRED');

    // -----------------------------------------------------------------------
    // TEST 9: Cross-User UTR Hijacking Prevention
    // -----------------------------------------------------------------------
    console.log('\nTest 9: Cross-user UTR tampering attempt ...');
    const aliceUtr = `UTR-ALICE-${Date.now()}`;
    devFallbackStore.addPaymentSubmission({
      referenceNumber: `VKA-ALICE-${Date.now()}`,
      participantName: 'Alice Verified',
      email: 'alice@example.com',
      phone: '9876543210',
      itemType: 'NOTE',
      itemId: PAID_FILE_ID,
      itemTitle: 'Phonics Decodable Stories',
      amount: 99,
      paymentMethod: 'MANUAL_UPI',
      utrNumber: aliceUtr,
      status: 'VERIFIED',
      verifiedBy: 'Administrator',
    });

    // Eve attempts to claim Alice's verified UTR with her own email
    const eveTamperRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Eve Attacker',
        buyerEmail: 'eve@example.com',
        transactionReference: aliceUtr,
      }),
    });
    const eveTamperData = await eveTamperRes.json();

    assert('Cross-user UTR tampering returns HTTP 403 Forbidden', eveTamperRes.status === 403);
    assert('Cross-user tampering code is PAYMENT_USER_MISMATCH', eveTamperData.code === 'PAYMENT_USER_MISMATCH');
    assert('Cross-user tampering does NOT issue downloadToken', eveTamperData.data?.downloadToken === undefined);

    // -----------------------------------------------------------------------
    // TEST 10: Cross-Item Reference Tampering Prevention
    // -----------------------------------------------------------------------
    console.log('\nTest 10: Cross-item reference tampering attempt ...');
    const courseUtr = `UTR-COURSE-${Date.now()}`;
    devFallbackStore.addPaymentSubmission({
      referenceNumber: `VKA-COURSE-${Date.now()}`,
      participantName: 'Bob Student',
      email: 'bob@example.com',
      phone: '9876543210',
      itemType: 'COURSE',
      itemId: 'LEVEL_1',
      itemTitle: 'Basic Phonics Course',
      amount: 1000,
      paymentMethod: 'MANUAL_UPI',
      utrNumber: courseUtr,
      status: 'VERIFIED',
      verifiedBy: 'Administrator',
    });

    const itemTamperRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Bob Student',
        buyerEmail: 'bob@example.com',
        transactionReference: courseUtr,
      }),
    });
    const itemTamperData = await itemTamperRes.json();

    assert('Cross-item reference tampering returns HTTP 403 Forbidden', itemTamperRes.status === 403);
    assert('Cross-item tampering code is PAYMENT_ITEM_MISMATCH', itemTamperData.code === 'PAYMENT_ITEM_MISMATCH');
    assert('Cross-item tampering does NOT issue downloadToken', itemTamperData.data?.downloadToken === undefined);

    // -----------------------------------------------------------------------
    // TEST 11: Insufficient Payment Amount Rejection
    // -----------------------------------------------------------------------
    console.log('\nTest 11: Insufficient payment amount rejection ...');
    const lowUtr = `UTR-LOW-${Date.now()}`;
    devFallbackStore.addPaymentSubmission({
      referenceNumber: `VKA-LOW-${Date.now()}`,
      participantName: 'Charlie Low',
      email: 'charlie@example.com',
      phone: '9876543210',
      itemType: 'NOTE',
      itemId: PAID_FILE_ID,
      itemTitle: 'Phonics Decodable Stories',
      amount: 49, // Requires 99
      paymentMethod: 'MANUAL_UPI',
      utrNumber: lowUtr,
      status: 'VERIFIED',
      verifiedBy: 'Administrator',
    });

    const lowRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Charlie Low',
        buyerEmail: 'charlie@example.com',
        transactionReference: lowUtr,
      }),
    });
    const lowData = await lowRes.json();

    assert('Insufficient payment amount returns HTTP 403 Forbidden', lowRes.status === 403);
    assert('Insufficient amount code is PAYMENT_AMOUNT_INSUFFICIENT', lowData.code === 'PAYMENT_AMOUNT_INSUFFICIENT');
    assert('Insufficient amount does NOT issue downloadToken', lowData.data?.downloadToken === undefined);

    // -----------------------------------------------------------------------
    // TEST 12: Legitimate Approved Manual UPI Payment Success & Download
    // -----------------------------------------------------------------------
    console.log('\nTest 12: Legitimate approved manual UPI payment unlocks download ...');
    // Alice requests with matching email and verified UTR
    const aliceValidRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Alice Verified',
        buyerEmail: 'alice@example.com',
        transactionReference: aliceUtr,
      }),
    });
    const aliceValidData = await aliceValidRes.json();

    assert('Approved manual payment returns HTTP 200 OK', aliceValidRes.status === 200);
    assert('Approved manual payment success is true', aliceValidData.success === true);
    assert('Approved manual payment issues downloadToken', typeof aliceValidData.data?.downloadToken === 'string');
    assert('Download URL does not expose a token parameter', !aliceValidData.data?.downloadUrl?.includes('token='));

    // Test downloading with the issued token
    const aliceDownloadRes = await fetch(`${baseUrl}${aliceValidData.data.downloadUrl}`, {
      headers: { 'X-Download-Token': aliceValidData.data.downloadToken },
    });
    assert('Download with issued token succeeds with HTTP 200 OK', aliceDownloadRes.status === 200);
    const contentType = aliceDownloadRes.headers.get('content-type') || '';
    assert('Download content-type is PDF or text stream', contentType.includes('pdf') || contentType.includes('text'));
    assert('Authorized downloads are private and non-cacheable', aliceDownloadRes.headers.get('cache-control') === 'private, no-store');

    // -----------------------------------------------------------------------
    // TEST 13: Legitimate PayU Verified Payment Success & Status Polling
    // -----------------------------------------------------------------------
    console.log('\nTest 13: Legitimate PayU gateway verified payment flow ...');
    const payuTxnid = `payu_sec_test_${Date.now()}`;
    const payuEmail = 'payu.buyer@example.com';
    const payuAmount = '99.00';

    // Register pending PayU submission in store
    devFallbackStore.addPaymentSubmission({
      referenceNumber: payuTxnid,
      participantName: 'PayU Customer',
      email: payuEmail,
      phone: '9876543210',
      itemType: 'NOTE',
      itemId: PAID_FILE_ID,
      itemTitle: 'Jolly Phonics Stories',
      amount: 99,
      paymentMethod: 'ONLINE_GATEWAY',
      utrNumber: payuTxnid,
      status: 'PENDING_VERIFICATION',
    });

    // Compute authentic PayU reverse hash
    // SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
    const payuProductinfo = 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)';
    const payuFirstname = 'PayU Customer';
    const payuStatus = 'success';
    const payuUdf1 = PAID_FILE_ID;
    const payuUdf2 = 'NOTE';

    const reverseHashData = [
      PAYU_SALT,
      payuStatus,
      '', '', '', '', '', // udf10 - udf6
      '', '', '', // udf5, udf4, udf3
      payuUdf2,
      payuUdf1,
      payuEmail,
      payuFirstname,
      payuProductinfo,
      payuAmount,
      payuTxnid,
      PAYU_KEY,
    ].join('|');

    const authenticHash = crypto.createHash('sha512').update(reverseHashData).digest('hex');

    // Simulate PayU authentic POST callback
    const payuCallbackRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: PAYU_KEY,
        txnid: payuTxnid,
        amount: payuAmount,
        productinfo: payuProductinfo,
        firstname: payuFirstname,
        email: payuEmail,
        status: payuStatus,
        udf1: payuUdf1,
        udf2: payuUdf2,
        hash: authenticHash,
        mihpayid: 'MIHPAY_SEC_99999',
      }).toString(),
      redirect: 'manual',
    });

    assert('PayU authentic callback redirects with HTTP 302', payuCallbackRes.status === 302);
    const redirectLocation = payuCallbackRes.headers.get('location') || '';
    assert('PayU redirect URL indicates success', redirectLocation.includes('status=success'));
    assert('PayU redirect URL does not contain a download token', !redirectLocation.includes('token='));

    // Check GET /status/:reference recognizing verifiedBy = 'PAYU_GATEWAY'
    const statusRes = await fetch(`${baseUrl}/api/payments/status/${payuTxnid}`);
    const statusData = await statusRes.json();

    assert('Status polling for authentic PayU payment returns HTTP 200', statusRes.status === 200);
    assert('Status is VERIFIED', statusData.status === 'VERIFIED');
    assert('Status endpoint provides verified downloadUrl', typeof statusData.data?.downloadUrl === 'string');
    assert('Status download URL does not contain token data', !statusData.data?.downloadUrl?.includes('token='));
    assert('Status endpoint does NOT reject as unverified simulated gateway', statusRes.status !== 403);

    // Check purchase endpoint unlock with PayU txnid
    const payuPurchaseRes = await fetch(`${baseUrl}/api/files/public/${PAID_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'PayU Customer',
        buyerEmail: payuEmail,
        transactionReference: payuTxnid,
      }),
    });
    const payuPurchaseData = await payuPurchaseRes.json();

    assert('Purchase unlock with verified PayU txnid returns HTTP 200', payuPurchaseRes.status === 200);
    assert('Purchase unlock issues valid downloadToken', typeof payuPurchaseData.data?.downloadToken === 'string');

    // -----------------------------------------------------------------------
    // TEST 14: Tampered PayU Hash Rejection
    // -----------------------------------------------------------------------
    console.log('\nTest 14: Tampered PayU hash rejection ...');
    const tamperedPayuTxnid = `payu_fake_${Date.now()}`;
    const fakeHashCallbackRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: PAYU_KEY,
        txnid: tamperedPayuTxnid,
        amount: '99.00',
        productinfo: payuProductinfo,
        firstname: 'Attacker',
        email: 'attacker@example.com',
        status: 'success',
        udf1: PAID_FILE_ID,
        hash: 'bad_forged_hash_value_1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      }).toString(),
      redirect: 'manual',
    });

    const fakeRedirect = fakeHashCallbackRes.headers.get('location') || '';
    assert('Tampered PayU callback redirects with HASH_TAMPERED reason', fakeRedirect.includes('HASH_TAMPERED'));

    // -----------------------------------------------------------------------
    // TEST 15: Free Study Material Downloads (Always accessible without payment)
    // -----------------------------------------------------------------------
    console.log('\nTest 15: Free study material access without payment ...');
    // Direct download without token
    const freeDownloadRes = await fetch(`${baseUrl}/api/files/public/${FREE_FILE_ID}/download`);
    assert('Free material download directly without token returns HTTP 200', freeDownloadRes.status === 200);

    // Calling purchase endpoint on free material immediately returns token
    const freePurchaseRes = await fetch(`${baseUrl}/api/files/public/${FREE_FILE_ID}/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Free Visitor',
        buyerEmail: 'free@example.com',
      }),
    });
    const freePurchaseData = await freePurchaseRes.json();

    assert('Free material purchase returns HTTP 200 OK', freePurchaseRes.status === 200);
    assert('Free material purchase issues downloadToken with price 0', freePurchaseData.data?.price === 0);
    assert('Free material token is valid', typeof freePurchaseData.data?.downloadToken === 'string');

  } catch (err: any) {
    console.error('Unexpected error during test execution:', err);
    failed++;
  } finally {
    server.close();
  }

  console.log('\n========================================================================');
  console.log(`TEST RESULTS: ${passed} passed, ${failed} failed`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runPaidMaterialPurchaseSecuritySuite();
