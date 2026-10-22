import http from 'http';
import jwt from 'jsonwebtoken';
import app from '../src/app';
import { prisma } from '../src/db';
import { devFallbackStore } from '../src/utils/devFallbackStore';

async function runHomePageDocPriceSyncTest() {
  console.log('\n========================================================================');
  console.log('🧪 VERIFYING ADMIN DOCUMENT PRICE UPDATE SYNC WITH HOME PAGE & PAYU');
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

  const JWT_SECRET = process.env.JWT_SECRET || 'secure_jwt_secret_key_2026';

  // Ensure an admin user exists or token is generated
  let adminUser: any = null;
  try {
    adminUser = await prisma.user.findFirst({
      where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
    });
  } catch {}

  const adminId = adminUser?.id || 'admin-test-uid-001';
  const adminToken = jwt.sign(
    {
      id: adminId,
      sub: adminId,
      email: adminUser?.email || 'admin@vijiskidsacademy.com',
      role: 'SUPER_ADMIN',
      name: 'Super Administrator',
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );

  try {
    const docId = 'res-jolly-phonics-decodable-stories-99';

    // Step 1: Admin Updates Document Price to 199
    console.log('Step 1: Admin updates document price to ₹199 via PATCH /api/files/admin/:id ...');
    const updateRes = await fetch(`${baseUrl}/api/files/admin/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        price: 199,
        title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
      }),
    });

    const updateData = await updateRes.json();
    assert('Admin PATCH /api/files/admin/:id returns 200 OK', updateRes.status === 200);
    assert('Admin PATCH returns success: true', updateData.success === true);
    assert('Admin PATCH response reflects price 199', Number(updateData.data?.price) === 199);

    // Step 2: Home Page Public API GET /api/files/public
    console.log('\nStep 2: Testing public Home Page document API (GET /api/files/public) ...');
    const publicRes = await fetch(`${baseUrl}/api/files/public`);
    const publicData = await publicRes.json();

    assert('GET /api/files/public returns 200 OK', publicRes.status === 200);
    assert('GET /api/files/public returns array of files', Array.isArray(publicData.data) && publicData.data.length > 0);

    const updatedPublicDoc = publicData.data.find((f: any) => f.id === docId);
    assert('Updated document exists in public Home Page response', !!updatedPublicDoc);
    assert('Updated document in Home Page response has price = 199', Number(updatedPublicDoc?.price) === 199);
    assert('Updated document is marked isPaid = true', updatedPublicDoc?.isPaid === true);

    const otherDoc = publicData.data.find((f: any) => f.id === 'res-jolly-phonics-long-vowel-sounds');
    assert('Other public resources are NOT dropped after DB upsert', !!otherDoc);

    // Step 3: Admin All Files API GET /api/files/admin/all
    console.log('\nStep 3: Testing admin all files API (GET /api/files/admin/all) ...');
    const adminAllRes = await fetch(`${baseUrl}/api/files/admin/all`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    const adminAllData = await adminAllRes.json();
    assert('GET /api/files/admin/all returns 200 OK', adminAllRes.status === 200);
    const adminDoc = adminAllData.data?.find((f: any) => f.id === docId);
    assert('Admin all files list contains updated doc with price = 199', Number(adminDoc?.price) === 199);

    // Step 4: Payments Config API GET /api/payments/config
    console.log('\nStep 4: Testing dynamic checkout catalog sync (GET /api/payments/config) ...');
    const configRes = await fetch(`${baseUrl}/api/payments/config`);
    const configData = await configRes.json();
    assert('GET /api/payments/config returns 200 OK', configRes.status === 200);
    const catalogItem = configData.data?.catalog?.notes?.find((c: any) => c.id === docId);
    assert('Catalog in payment config updated amount to 199', catalogItem?.amount === 199);

    // Step 5: PayU Checkout Order creation with updated price
    console.log('\nStep 5: Testing PayU Checkout order creation with updated price ...');
    const orderRes = await fetch(`${baseUrl}/api/payments/payu/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemId: docId,
        itemType: 'NOTE',
        participantName: 'Sanjay Test Parent',
        email: 'sanjay.parent@gmail.com',
        phone: '9876543210',
      }),
    });
    const orderData = await orderRes.json();
    assert('PayU create-order returns 200 OK', orderRes.status === 200);
    assert('PayU order params has amount 199.00', orderData.data?.params?.amount === '199.00');
    assert('PayU order hash is generated', !!orderData.data?.params?.hash);

    // Step 6: Admin Updates Price to 149
    console.log('\nStep 6: Admin updates document price again to ₹149 ...');
    const updateRes2 = await fetch(`${baseUrl}/api/files/admin/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        price: 149,
      }),
    });
    assert('Second PATCH returns 200 OK', updateRes2.status === 200);

    const publicRes2 = await fetch(`${baseUrl}/api/files/public`);
    const publicData2 = await publicRes2.json();
    const doc149 = publicData2.data.find((f: any) => f.id === docId);
    assert('Home Page public API reflects new price ₹149 immediately', Number(doc149?.price) === 149);

    // Step 7: Restore back to default ₹99 for suite idempotency
    console.log('\nStep 7: Resetting document price back to ₹99 ...');
    await fetch(`${baseUrl}/api/files/admin/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ price: 99 }),
    });
    const publicRes3 = await fetch(`${baseUrl}/api/files/public`);
    const publicData3 = await publicRes3.json();
    const doc99 = publicData3.data.find((f: any) => f.id === docId);
    assert('Document price restored to ₹99 for clean state', Number(doc99?.price) === 99);

  } finally {
    server.close();
  }

  console.log('\n========================================================================');
  console.log(`📊 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runHomePageDocPriceSyncTest().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
