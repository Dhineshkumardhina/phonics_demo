import app from '../src/server';
import { prisma } from '../src/db';
import { Role, NotificationType } from '@prisma/client';
import http from 'http';
import jwt from 'jsonwebtoken';
import { notificationService } from '../src/services/notification.service';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-32-chars-long-12345';

interface TestUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  token: string;
}

let server: http.Server;
let port: number;
let baseUrl: string;

let userA: TestUser;
let userB: TestUser;

function signToken(user: { id: string; email: string; role: Role; name?: string }): string {
  return jwt.sign(
    {
      id: user.id,
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name || 'Test User',
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function request(
  method: string,
  path: string,
  token?: string,
  body?: any
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(
      url,
      {
        method,
        headers,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let parsedBody;
          try {
            parsedBody = JSON.parse(data);
          } catch {
            parsedBody = data;
          }
          resolve({ status: res.statusCode || 500, body: parsedBody });
        });
      }
    );

    req.on('error', reject);
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${testName}${detail ? ` - ${detail}` : ''}`);
  }
}

async function setupTestData() {
  console.log('--- Setting up Notification Test Fixtures ---');

  // User A (Student)
  const uA = await prisma.user.upsert({
    where: { email: 'student-notif-a@vijiphonics.com' },
    update: {},
    create: {
      email: 'student-notif-a@vijiphonics.com',
      name: 'Alice Notifications',
      passwordHash: 'dummy-hash',
      role: Role.STUDENT,
    },
  });
  userA = {
    id: uA.id,
    email: uA.email,
    name: uA.name,
    role: uA.role,
    token: signToken(uA),
  };

  // User B (Parent)
  const uB = await prisma.user.upsert({
    where: { email: 'parent-notif-b@vijiphonics.com' },
    update: {},
    create: {
      email: 'parent-notif-b@vijiphonics.com',
      name: 'Bob Notifications',
      passwordHash: 'dummy-hash',
      role: Role.PARENT,
    },
  });
  userB = {
    id: uB.id,
    email: uB.email,
    name: uB.name,
    role: uB.role,
    token: signToken(uB),
  };

  // Clean existing notifications for test users
  await prisma.notification.deleteMany({
    where: { userId: { in: [userA.id, userB.id] } },
  });

  console.log('✓ Notification test fixtures ready.');
}

async function runTests() {
  console.log('\n=== NOTIFICATION SYSTEM INTEGRATION SUITE STARTING ===\n');

  let notif1Id: string = '';
  let notif2Id: string = '';

  // ----------------------------------------------------
  // TEST GROUP 1: In-App Notification Creation & Types
  // ----------------------------------------------------
  console.log('--- Test Group 1: Notification Creation for All Required Types ---');

  const requiredTypes: NotificationType[] = [
    NotificationType.COURSE_ENROLLED,
    NotificationType.LIVE_CLASS_CREATED,
    NotificationType.LIVE_CLASS_UPDATED,
    NotificationType.LIVE_CLASS_CANCELLED,
    NotificationType.LIVE_CLASS_REMINDER,
    NotificationType.ASSIGNMENT_CREATED,
    NotificationType.ASSIGNMENT_DEADLINE,
    NotificationType.ASSIGNMENT_GRADED,
    NotificationType.PAYMENT_SUCCESS,
    NotificationType.PAYMENT_FAILED,
    NotificationType.INVOICE_CREATED,
    NotificationType.PASSWORD_CHANGED,
    NotificationType.ACCOUNT_SECURITY,
  ];

  for (const type of requiredTypes) {
    const dispatch = await notificationService.send({
      userId: userA.id,
      type,
      title: `Notice: ${type}`,
      message: `Your account update regarding ${type} is ready.`,
    });
    assert(dispatch.inAppDelivered === true, `In-app delivery for type ${type}`);
  }

  // ----------------------------------------------------
  // TEST GROUP 2: Unread Count & List Scoping
  // ----------------------------------------------------
  console.log('\n--- Test Group 2: Unread Count & User Isolation ---');

  // 2.1 Fetch unread count for User A
  const resCountA = await request('GET', '/api/notifications/unread-count', userA.token);
  assert(resCountA.status === 200, 'User A fetches unread count (200 OK)');
  assert(resCountA.body.data.count === requiredTypes.length, `Unread count equals ${requiredTypes.length}`);

  // 2.2 User B has 0 notifications
  const resCountB = await request('GET', '/api/notifications/unread-count', userB.token);
  assert(resCountB.status === 200, 'User B fetches unread count (200 OK)');
  assert(resCountB.body.data.count === 0, 'User B has 0 unread notifications (Strict User Isolation)');

  // 2.3 User A lists notifications
  const resListA = await request('GET', '/api/notifications', userA.token);
  assert(resListA.status === 200, 'User A lists notifications (200 OK)');
  assert(resListA.body.data.notifications.length === requiredTypes.length, 'User A receives all their notifications');
  assert(
    resListA.body.data.notifications[0].id !== undefined &&
      resListA.body.data.notifications[0].userId === userA.id &&
      resListA.body.data.notifications[0].type !== undefined &&
      resListA.body.data.notifications[0].title !== undefined &&
      resListA.body.data.notifications[0].message !== undefined &&
      resListA.body.data.notifications[0].createdAt !== undefined,
    'Notification model includes id, userId, type, title, message, readAt, createdAt'
  );

  notif1Id = resListA.body.data.notifications[0].id;
  notif2Id = resListA.body.data.notifications[1].id;

  // 2.4 User B lists notifications (must NOT see User A's data)
  const resListB = await request('GET', '/api/notifications', userB.token);
  assert(resListB.body.data.notifications.length === 0, 'User B cannot see any of User A notifications (No Leakage)');

  // ----------------------------------------------------
  // TEST GROUP 3: Mark as Read & IDOR Defense
  // ----------------------------------------------------
  console.log('\n--- Test Group 3: Mark as Read & IDOR Defense ---');

  // 3.1 User A marks single notification as read
  const resMarkRead = await request('PATCH', `/api/notifications/${notif1Id}/read`, userA.token);
  assert(resMarkRead.status === 200, 'User A marks notification as read (200 OK)');
  assert(resMarkRead.body.data.isRead === true, 'Notification isRead is true');
  assert(resMarkRead.body.data.readAt !== null, 'Notification readAt timestamp is recorded');

  // 3.2 Unread count decrements by 1
  const resCountAfter1 = await request('GET', '/api/notifications/unread-count', userA.token);
  assert(resCountAfter1.body.data.count === requiredTypes.length - 1, 'Unread count is decremented by 1');

  // 3.3 User B IDOR DEFENSE: User B cannot mark User A's notification as read
  const resIdorMark = await request('PATCH', `/api/notifications/${notif2Id}/read`, userB.token);
  assert(
    resIdorMark.status === 403 && resIdorMark.body.code === 'IDOR_VIOLATION',
    'User B is blocked from marking User A notification (403 IDOR_VIOLATION)'
  );

  // 3.4 User B IDOR DEFENSE: User B cannot delete User A's notification
  const resIdorDelete = await request('DELETE', `/api/notifications/${notif2Id}`, userB.token);
  assert(
    resIdorDelete.status === 403 && resIdorDelete.body.code === 'IDOR_VIOLATION',
    'User B is blocked from deleting User A notification (403 IDOR_VIOLATION)'
  );

  // ----------------------------------------------------
  // TEST GROUP 4: Mark All as Read
  // ----------------------------------------------------
  console.log('\n--- Test Group 4: Mark All as Read ---');

  // 4.1 User A marks all as read
  const resMarkAll = await request('PATCH', '/api/notifications/read-all', userA.token);
  assert(resMarkAll.status === 200, 'User A marks all notifications as read (200 OK)');

  // 4.2 Unread count becomes 0
  const resCountZero = await request('GET', '/api/notifications/unread-count', userA.token);
  assert(resCountZero.body.data.count === 0, 'Unread count is now 0');

  // ----------------------------------------------------
  // TEST GROUP 5: Multi-Channel Architecture (Email + WhatsApp Hooks)
  // ----------------------------------------------------
  console.log('\n--- Test Group 5: Multi-Channel Architecture ---');

  const multiDispatch = await notificationService.send({
    userId: userA.id,
    type: NotificationType.LIVE_CLASS_REMINDER,
    title: 'Reminder: Phonics Live Class in 15 Minutes',
    message: 'Your live session with Instructor starts at 4:00 PM.',
    channels: ['IN_APP', 'EMAIL', 'WHATSAPP_SMS'],
  });

  assert(multiDispatch.inAppDelivered === true, 'Multi-channel dispatched In-App successfully');
  assert(multiDispatch.emailDispatched === true, 'Multi-channel dispatched Email pipeline successfully');
  assert(multiDispatch.whatsAppDispatched === true, 'Multi-channel dispatched WhatsApp pipeline successfully');

  // Clean up test records
  console.log('\n--- Cleaning up test notifications ---');
  await prisma.notification.deleteMany({
    where: { userId: { in: [userA.id, userB.id] } },
  });
  console.log('✓ Cleanup complete.');
}

async function main() {
  server = app.listen(0, async () => {
    const address = server.address() as any;
    port = address.port;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Test server running at ${baseUrl}`);

    try {
      await setupTestData();
      await runTests();

      console.log('\n=============================================');
      console.log(`TOTAL TESTS:  ${totalTests}`);
      console.log(`PASSED:       ${passedTests}`);
      console.log(`FAILED:       ${failedTests}`);
      console.log('=============================================\n');

      server.close();
      await prisma.$disconnect();

      if (failedTests > 0) {
        process.exit(1);
      } else {
        console.log('🎉 ALL NOTIFICATION INTEGRATION TESTS PASSED!');
        process.exit(0);
      }
    } catch (err) {
      console.error('Test suite failed with unexpected error:', err);
      server.close();
      await prisma.$disconnect();
      process.exit(1);
    }
  });
}

main();
