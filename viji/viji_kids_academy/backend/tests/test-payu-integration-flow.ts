import http from 'http';
import crypto from 'crypto';
import app from '../src/app';
import { PayUService } from '../src/services/payu.service';

async function runE2EVerification() {
  console.log('\n========================================================================');
  console.log('🔍 VERIFYING PAYU END-TO-END INTEGRATION & SECURITY FLOW');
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
  const salt = process.env.PAYU_MERCHANT_SALT!;
  const merchantKey = process.env.PAYU_MERCHANT_KEY!;

  try {
    // -----------------------------------------------------------------------
    // Step 1: Config endpoint & CSP Header Verification
    // -----------------------------------------------------------------------
    console.log('Step 1: Testing GET /api/payments/config & CSP Headers ...');
    const configRes = await fetch(`${baseUrl}/api/payments/config`);
    const configData = await configRes.json();

    assert('GET /api/payments/config responds with 200 OK', configRes.status === 200);
    assert('Payment config exposes gateway.payu.enabled = true', configData.data?.gateway?.payu?.enabled === true);
    assert('Payment config exposes gateway.payu.env = production', configData.data?.gateway?.payu?.env === 'production');

    const cspHeader = configRes.headers.get('content-security-policy') || '';
    assert('CSP form-action allows secure.payu.in', cspHeader.includes('form-action') && cspHeader.includes('https://secure.payu.in'));
    assert('CSP form-action allows sandboxsecure.payu.in', cspHeader.includes('https://sandboxsecure.payu.in'));

    // -----------------------------------------------------------------------
    // Step 2: Create PayU Order (Single Item)
    // -----------------------------------------------------------------------
    console.log('\nStep 2: Testing POST /api/payments/payu/create-order (Single Item) ...');
    const orderPayload = {
      itemId: 'res-jolly-phonics-decodable-stories-99',
      itemType: 'NOTE',
      participantName: 'Raju Test Student',
      email: 'raju.tester@gmail.com',
      phone: '9876543210',
      address: '123 Test Street',
      city: 'Chennai',
      pincode: '600001',
    };

    const orderRes = await fetch(`${baseUrl}/api/payments/payu/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    const orderData = await orderRes.json();

    assert('POST /api/payments/payu/create-order returns 200 OK', orderRes.status === 200);
    assert('Create order returns success: true', orderData.success === true);
    assert('Create order returns actionUrl for PayU production checkout', orderData.data?.actionUrl === 'https://secure.payu.in/_payment');
    assert('Create order returns txnid starting with payu_', typeof orderData.data?.params?.txnid === 'string' && orderData.data?.params?.txnid.startsWith('payu_'));
    assert('Create order sets amount formatted to 2 decimals (99.00)', orderData.data?.params?.amount === '99.00');
    assert('Create order calculates a 128-char hex SHA-512 hash', typeof orderData.data?.params?.hash === 'string' && orderData.data?.params?.hash.length === 128);
    assert('Create order preserves itemId in udf1', orderData.data?.params?.udf1 === 'res-jolly-phonics-decodable-stories-99');
    assert('Create order sets callback surl / furl to /api/payments/payu/response', orderData.data?.params?.surl?.includes('/api/payments/payu/response'));

    const txnId1 = orderData.data?.params?.txnid;

    // -----------------------------------------------------------------------
    // Step 2b: Cart Checkout Order (Strict Server Verification)
    // -----------------------------------------------------------------------
    console.log('\nStep 2b: Testing Cart Checkout (POST /api/payments/payu/create-order) ...');
    const cartOrderPayload = {
      itemId: 'cart-order',
      itemType: 'PRODUCT',
      itemTitle: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds) x1',
      cartItems: [
        {
          id: 'res-jolly-phonics-decodable-stories-99',
          title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
          price: 99,
          quantity: 1,
        },
      ],
      participantName: 'Raju Cart Buyer',
      email: 'cart.buyer@gmail.com',
      phone: '9876543210',
      address: '456 Cart Lane',
      city: 'Madurai',
      pincode: '625001',
    };

    const cartOrderRes = await fetch(`${baseUrl}/api/payments/payu/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cartOrderPayload),
    });
    const cartOrderData = await cartOrderRes.json();

    assert('Cart checkout create-order returns 200 OK', cartOrderRes.status === 200);
    assert('Cart checkout returns success: true', cartOrderData.success === true);
    assert('Cart checkout sets verified amount 99.00', cartOrderData.data?.params?.amount === '99.00');
    assert('Cart checkout preserves cart-order in udf1', cartOrderData.data?.params?.udf1 === 'cart-order');

    // -----------------------------------------------------------------------
    // Step 2c: Price Tampering Defense in create-order
    // -----------------------------------------------------------------------
    console.log('\nStep 2c: Testing Price Tampering Defense in create-order ...');
    const tamperedOrderRes = await fetch(`${baseUrl}/api/payments/payu/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: 'non-existent-item-id-999',
        itemType: 'NOTE',
        customAmount: 1, // Client tries to name their own price
        participantName: 'Attacker',
        email: 'attacker@evil.com',
        phone: '9876543210',
      }),
    });
    assert('Arbitrary non-catalog item price is rejected (HTTP 400)', tamperedOrderRes.status === 400);

    // -----------------------------------------------------------------------
    // Step 3: Legitimate PayU Callback (POST /api/payments/payu/response)
    // -----------------------------------------------------------------------
    console.log('\nStep 3: Simulating Authentic PayU Callback with Valid Reverse Hash ...');

    const callbackData: Record<string, string> = {
      key: merchantKey,
      txnid: txnId1,
      amount: '99.00',
      productinfo: orderData.data?.params?.productinfo,
      firstname: 'Raju Test Student',
      email: 'raju.tester@gmail.com',
      phone: '9876543210',
      status: 'success',
      udf1: 'res-jolly-phonics-decodable-stories-99',
      udf2: 'NOTE',
      udf3: '9876543210',
      udf4: '123 Test Street',
      udf5: 'Chennai 600001',
      mihpayid: '998877665544',
      bank_ref_num: 'SBI8829104',
      hash: '',
    };

    const reverseHashString = `${salt}|success||||||${callbackData.udf5}|${callbackData.udf4}|${callbackData.udf3}|${callbackData.udf2}|${callbackData.udf1}|${callbackData.email}|${callbackData.firstname}|${callbackData.productinfo}|${callbackData.amount}|${txnId1}|${merchantKey}`;
    callbackData.hash = crypto.createHash('sha512').update(reverseHashString).digest('hex');

    const callbackRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(callbackData).toString(),
      redirect: 'manual',
    });

    assert('Callback endpoint redirects (302) customer back to frontend', callbackRes.status === 302);
    const location = callbackRes.headers.get('location') || '';
    assert('Redirect target contains status=success', location.includes('status=success'));
    assert('Redirect target contains matching transaction ref', location.includes(`ref=${encodeURIComponent(txnId1)}`));
    assert('Redirect target identifies note resource without exposing a token', !location.includes('token=') && location.includes('fileId=res-jolly-phonics-decodable-stories-99'));

    // -----------------------------------------------------------------------
    // Step 4: Duplicate Callback / Replay Idempotency
    // -----------------------------------------------------------------------
    console.log('\nStep 4: Testing Duplicate / Replayed Callback Idempotency ...');
    const duplicateRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(callbackData).toString(),
      redirect: 'manual',
    });
    assert('Duplicate callback redirects (302) safely without error', duplicateRes.status === 302);
    const dupLocation = duplicateRes.headers.get('location') || '';
    assert('Duplicate callback indicates success with duplicate flag', dupLocation.includes('status=success') && dupLocation.includes('duplicate=1'));

    // -----------------------------------------------------------------------
    // Step 5: Forged Hash Tampering Defense
    // -----------------------------------------------------------------------
    console.log('\nStep 5: Testing Security Defense against Tampered/Forged Hash ...');
    const forgedCallback = { ...callbackData, hash: 'bad_forged_hash_value_12345' };
    const forgedRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(forgedCallback).toString(),
      redirect: 'manual',
    });

    assert('Tampered callback redirects (302) to prevent hanging user session', forgedRes.status === 302);
    const forgedLocation = forgedRes.headers.get('location') || '';
    assert('Tampered callback is rejected with status=failed and reason=HASH_TAMPERED', forgedLocation.includes('status=failed') && forgedLocation.includes('HASH_TAMPERED'));

    // -----------------------------------------------------------------------
    // Step 6: Callback with Unrecognized txnid (Not Initiated)
    // -----------------------------------------------------------------------
    console.log('\nStep 6: Testing Callback with Unrecognized Transaction ID ...');
    const fakeTxnid = `payu_unrecognized_${Date.now()}`;
    const unrecHashString = `${salt}|success|||||||||NOTE|res-jolly-phonics-decodable-stories-99|fake@test.com|Fake|Phonics|99.00|${fakeTxnid}|${merchantKey}`;
    const unrecHash = crypto.createHash('sha512').update(unrecHashString).digest('hex');

    const unrecRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: merchantKey,
        txnid: fakeTxnid,
        amount: '99.00',
        productinfo: 'Phonics',
        firstname: 'Fake',
        email: 'fake@test.com',
        status: 'success',
        udf1: 'res-jolly-phonics-decodable-stories-99',
        udf2: 'NOTE',
        hash: unrecHash,
      }).toString(),
      redirect: 'manual',
    });

    assert('Unrecognized transaction callback redirects 302', unrecRes.status === 302);
    const unrecLocation = unrecRes.headers.get('location') || '';
    assert('Unrecognized transaction is rejected with TRANSACTION_NOT_FOUND', unrecLocation.includes('TRANSACTION_NOT_FOUND'));

    // -----------------------------------------------------------------------
    // Step 7: Amount Mismatch Attack in Callback
    // -----------------------------------------------------------------------
    console.log('\nStep 7: Testing Callback Amount Mismatch Attack ...');
    // Create new order for 99.00
    const orderRes2 = await fetch(`${baseUrl}/api/payments/payu/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE',
        participantName: 'Amount Test',
        email: 'amount.test@example.com',
      }),
    });
    const orderData2 = await orderRes2.json();
    const txnId2 = orderData2.data?.params?.txnid;

    // Send callback with amount 10.00 instead of 99.00
    const underpayHashString = `${salt}|success|||||||||NOTE|res-jolly-phonics-decodable-stories-99|amount.test@example.com|Amount Test|Phonics|10.00|${txnId2}|${merchantKey}`;
    const underpayHash = crypto.createHash('sha512').update(underpayHashString).digest('hex');

    const underpayRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: merchantKey,
        txnid: txnId2,
        amount: '10.00', // Underpaid!
        productinfo: 'Phonics',
        firstname: 'Amount Test',
        email: 'amount.test@example.com',
        status: 'success',
        udf1: 'res-jolly-phonics-decodable-stories-99',
        udf2: 'NOTE',
        hash: underpayHash,
      }).toString(),
      redirect: 'manual',
    });

    assert('Underpaid callback redirects 302', underpayRes.status === 302);
    const underpayLocation = underpayRes.headers.get('location') || '';
    assert('Underpaid callback is rejected with AMOUNT_MISMATCH', underpayLocation.includes('AMOUNT_MISMATCH'));

    // -----------------------------------------------------------------------
    // Step 8: Item Mismatch Attack in Callback
    // -----------------------------------------------------------------------
    console.log('\nStep 8: Testing Callback Item Mismatch Attack ...');
    const orderRes3 = await fetch(`${baseUrl}/api/payments/payu/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE',
        participantName: 'Item Test',
        email: 'item.test@example.com',
      }),
    });
    const orderData3 = await orderRes3.json();
    const txnId3 = orderData3.data?.params?.txnid;

    // Send callback with tampered udf1 item id
    const itemMismatchHashString = `${salt}|success|||||||||NOTE|different-expensive-course|item.test@example.com|Item Test|Phonics|99.00|${txnId3}|${merchantKey}`;
    const itemMismatchHash = crypto.createHash('sha512').update(itemMismatchHashString).digest('hex');

    const itemMismatchRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: merchantKey,
        txnid: txnId3,
        amount: '99.00',
        productinfo: 'Phonics',
        firstname: 'Item Test',
        email: 'item.test@example.com',
        status: 'success',
        udf1: 'different-expensive-course', // Tampered item
        udf2: 'NOTE',
        hash: itemMismatchHash,
      }).toString(),
      redirect: 'manual',
    });

    assert('Item mismatch callback redirects 302', itemMismatchRes.status === 302);
    const itemMismatchLocation = itemMismatchRes.headers.get('location') || '';
    assert('Item mismatch callback is rejected with ITEM_MISMATCH', itemMismatchLocation.includes('ITEM_MISMATCH'));

    // -----------------------------------------------------------------------
    // Step 9: Payment Failure / Cancelled Callback
    // -----------------------------------------------------------------------
    console.log('\nStep 9: Testing Payment Failure / Cancelled Callback ...');
    const orderRes4 = await fetch(`${baseUrl}/api/payments/payu/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: 'res-jolly-phonics-decodable-stories-99',
        itemType: 'NOTE',
        participantName: 'Fail Test',
        email: 'fail.test@example.com',
      }),
    });
    const orderData4 = await orderRes4.json();
    const txnId4 = orderData4.data?.params?.txnid;

    const failHashString = `${salt}|failure|||||||||NOTE|res-jolly-phonics-decodable-stories-99|fail.test@example.com|Fail Test|Phonics|99.00|${txnId4}|${merchantKey}`;
    const failHash = crypto.createHash('sha512').update(failHashString).digest('hex');

    const failRes = await fetch(`${baseUrl}/api/payments/payu/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        key: merchantKey,
        txnid: txnId4,
        amount: '99.00',
        productinfo: 'Phonics',
        firstname: 'Fail Test',
        email: 'fail.test@example.com',
        status: 'failure',
        error_Message: 'Bank transaction cancelled by user',
        udf1: 'res-jolly-phonics-decodable-stories-99',
        udf2: 'NOTE',
        hash: failHash,
      }).toString(),
      redirect: 'manual',
    });

    assert('Failed payment callback redirects 302', failRes.status === 302);
    const failLocation = failRes.headers.get('location') || '';
    assert('Failed callback redirect indicates status=failed', failLocation.includes('status=failed'));
    assert('Failed callback does not contain download token', !failLocation.includes('token='));

    // -----------------------------------------------------------------------
    // Step 10: Status Verification Integrity (Requirement 7 & 13)
    // -----------------------------------------------------------------------
    console.log('\nStep 10: Testing Status Polling & Access Verification ...');
    // Polling verified transaction
    const statusRes1 = await fetch(`${baseUrl}/api/payments/status/${txnId1}`);
    const statusData1 = await statusRes1.json();
    assert('Verified PayU transaction status is VERIFIED', statusData1.status === 'VERIFIED');
    assert('Verified PayU transaction returns valid downloadUrl', typeof statusData1.data?.downloadUrl === 'string');

    // Polling failed transaction
    const statusRes4 = await fetch(`${baseUrl}/api/payments/status/${txnId4}`);
    const statusData4 = await statusRes4.json();
    assert('Failed PayU transaction status is REJECTED', statusData4.status === 'REJECTED');
    assert('Failed PayU transaction downloadToken is null', statusData4.data?.downloadToken === null);

  } finally {
    server.close();
  }

  console.log('\n========================================================================');
  console.log(`TOTAL CHECKS: ${passed + failed}`);
  console.log(`PASSED:       ${passed}`);
  console.log(`FAILED:       ${failed}`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runE2EVerification().catch((err) => {
  console.error('E2E Verification Error:', err);
  process.exit(1);
});
