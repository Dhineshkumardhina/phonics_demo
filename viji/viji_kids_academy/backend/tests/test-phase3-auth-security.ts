import axios from 'axios';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../src/app';

let server: any = null;
let BASE_URL = 'http://127.0.0.1:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'viji_phonics_academy_secure_jwt_secret_key_2026_xyz';

interface TestResult {
  name: string;
  passed: boolean;
  expectedStatus: number;
  actualStatus: number;
  details?: string;
}

const results: TestResult[] = [];

function recordResult(name: string, passed: boolean, expected: number, actual: number, details?: string) {
  results.push({ name, passed, expectedStatus: expected, actualStatus: actual, details });
  console.log(`  ${passed ? '✅ PASS' : '❌ FAIL'}: ${name} (Expected ${expected}, got ${actual})`);
}

async function runPhase3AuthTests() {
  server = app.listen(0);
  const addr = server.address() as any;
  BASE_URL = `http://127.0.0.1:${addr.port}/api`;

  console.log('=================================================================');
  console.log('  VIJI PHONICS ACADEMY — PHASE 3 AUTHENTICATION SECURITY SUITE   ');
  console.log(`  Server listening on: ${BASE_URL}`);
  console.log('=================================================================\n');

  // -------------------------------------------------------------
  // TEST 1: DATABASE-BACKED LOGIN FOR ALL ROLES
  // -------------------------------------------------------------
  console.log('--- 1. Testing Legitimate Database-Backed Logins Across Roles ---');

  // SuperAdmin login
  try {
    const res = await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'admin@vijiskids.com',
      password: 'TestAdmin123!'
    });
    const passed = res.status === 200 && res.data.user?.role === 'SUPER_ADMIN';
    recordResult('1.1 SuperAdmin authenticates via bcrypt-hashed database record', passed, 200, res.status);
  } catch (err: any) {
    recordResult('1.1 SuperAdmin authenticates via bcrypt-hashed database record', false, 200, err.response?.status || 0, err.message);
  }

  // Teacher login
  try {
    const res = await axios.post(`${BASE_URL}/auth/teacher/login`, {
      identifier: 'sarah@vijiskids.com',
      password: 'TestTeacher123!'
    });
    const passed = res.status === 200 && res.data.user?.role === 'TEACHER';
    recordResult('1.2 Teacher authenticates via bcrypt-hashed database record', passed, 200, res.status);
  } catch (err: any) {
    recordResult('1.2 Teacher authenticates via bcrypt-hashed database record', false, 200, err.response?.status || 0, err.message);
  }

  // Parent login
  try {
    const res = await axios.post(`${BASE_URL}/auth/parent/login`, {
      identifier: 'parent@vijiskids.com',
      password: 'TestParent123!'
    });
    const passed = res.status === 200 && res.data.user?.role === 'PARENT';
    recordResult('1.3 Parent authenticates via bcrypt-hashed database record', passed, 200, res.status);
  } catch (err: any) {
    recordResult('1.3 Parent authenticates via bcrypt-hashed database record', false, 200, err.response?.status || 0, err.message);
  }

  // Student login
  try {
    const res = await axios.post(`${BASE_URL}/auth/student/login`, {
      identifier: 'student@vijiskids.com',
      password: 'TestStudent123!'
    });
    const passed = res.status === 200 && res.data.user?.role === 'STUDENT';
    recordResult('1.4 Student authenticates via bcrypt-hashed database record', passed, 200, res.status);
  } catch (err: any) {
    recordResult('1.4 Student authenticates via bcrypt-hashed database record', false, 200, err.response?.status || 0, err.message);
  }

  // -------------------------------------------------------------
  // TEST 2: REJECTION OF PREVIOUS FALLBACK PLAINTEXT PASSWORDS
  // -------------------------------------------------------------
  console.log('\n--- 2. Testing Rejection of Previous Fallback Plaintext Passwords ---');

  // Attempting old fallback weak password 'admin'
  try {
    const res = await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'admin@vijiskids.com',
      password: 'admin'
    });
    recordResult('2.1 Rejects obsolete fallback password "admin"', false, 401, res.status, 'Allowed weak password!');
  } catch (err: any) {
    const passed = err.response?.status === 401;
    recordResult('2.1 Rejects obsolete fallback password "admin"', passed, 401, err.response?.status || 0);
  }

  // Attempting old fallback weak password 'password'
  try {
    const res = await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'admin@vijiskids.com',
      password: 'password'
    });
    recordResult('2.2 Rejects obsolete fallback password "password"', false, 401, res.status, 'Allowed weak password!');
  } catch (err: any) {
    const passed = err.response?.status === 401;
    recordResult('2.2 Rejects obsolete fallback password "password"', passed, 401, err.response?.status || 0);
  }

  // Attempting old fallback weak password 'teacher'
  try {
    const res = await axios.post(`${BASE_URL}/auth/teacher/login`, {
      identifier: 'sarah@vijiskids.com',
      password: 'teacher'
    });
    recordResult('2.3 Rejects obsolete fallback password "teacher"', false, 401, res.status, 'Allowed weak password!');
  } catch (err: any) {
    const passed = err.response?.status === 401;
    recordResult('2.3 Rejects obsolete fallback password "teacher"', passed, 401, err.response?.status || 0);
  }

  // Attempting old fallback weak password 'student123'
  try {
    const res = await axios.post(`${BASE_URL}/auth/student/login`, {
      identifier: 'student@vijiskids.com',
      password: 'student123'
    });
    recordResult('2.4 Rejects obsolete fallback password "student123"', false, 401, res.status, 'Allowed weak password!');
  } catch (err: any) {
    const passed = err.response?.status === 401;
    recordResult('2.4 Rejects obsolete fallback password "student123"', passed, 401, err.response?.status || 0);
  }

  // -------------------------------------------------------------
  // TEST 3: RAW PASSWORD BYPASS PREVENTION
  // -------------------------------------------------------------
  console.log('\n--- 3. Testing Raw Password & Prototype Injection Defense ---');

  // Client attempts to pass _rawPassword in payload
  try {
    const res = await axios.post(`${BASE_URL}/auth/student/login`, {
      identifier: 'student@vijiskids.com',
      password: 'injected_password',
      _rawPassword: 'injected_password'
    });
    recordResult('3.1 Client-provided _rawPassword property is ignored', false, 401, res.status, 'Allowed raw password!');
  } catch (err: any) {
    const passed = err.response?.status === 401;
    recordResult('3.1 Client-provided _rawPassword property is ignored', passed, 401, err.response?.status || 0);
  }

  // -------------------------------------------------------------
  // TEST 4: ANTI-ACCOUNT ENUMERATION UNIFORMITY
  // -------------------------------------------------------------
  console.log('\n--- 4. Testing Anti-Enumeration Identical Responses ---');

  let wrongPwMsg = '';
  let unknownUserMsg = '';

  try {
    await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'admin@vijiskids.com',
      password: 'CompletelyWrongPassword123!'
    });
  } catch (err: any) {
    wrongPwMsg = err.response?.data?.message || '';
  }

  try {
    await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'nonexistent-user-xyz@vijiskids.com',
      password: 'CompletelyWrongPassword123!'
    });
  } catch (err: any) {
    unknownUserMsg = err.response?.data?.message || '';
  }

  const msgsMatch = wrongPwMsg.length > 0 && wrongPwMsg === unknownUserMsg;
  recordResult('4.1 Nonexistent user and wrong password return identical error messages', msgsMatch, 401, 401, `Message: "${wrongPwMsg}"`);

  // -------------------------------------------------------------
  // TEST 5: ROLE-MISMATCH ISOLATION (STUDENT CALLING ADMIN PORTAL)
  // -------------------------------------------------------------
  console.log('\n--- 5. Testing Portal Role Boundaries (RBAC) ---');

  try {
    const res = await axios.post(`${BASE_URL}/auth/admin/login`, {
      identifier: 'student@vijiskids.com',
      password: 'TestStudent123!'
    });
    recordResult('5.1 Student attempting to login via Admin Portal receives 403 Role Mismatch', false, 403, res.status, 'Allowed student in admin portal!');
  } catch (err: any) {
    const passed = err.response?.status === 403;
    recordResult('5.1 Student attempting to login via Admin Portal receives 403 Role Mismatch', passed, 403, err.response?.status || 0);
  }

  try {
    const res = await axios.post(`${BASE_URL}/auth/teacher/login`, {
      identifier: 'parent@vijiskids.com',
      password: 'TestParent123!'
    });
    recordResult('5.2 Parent attempting to login via Teacher Portal receives 403 Role Mismatch', false, 403, res.status, 'Allowed parent in teacher portal!');
  } catch (err: any) {
    const passed = err.response?.status === 403;
    recordResult('5.2 Parent attempting to login via Teacher Portal receives 403 Role Mismatch', passed, 403, err.response?.status || 0);
  }

  // -------------------------------------------------------------
  // TEST 6: PASSWORD POLICY ENFORCEMENT ON REGISTRATION & RESET
  // -------------------------------------------------------------
  console.log('\n--- 6. Testing Strict Password Policy Enforcement ---');

  // Too short (< 8 chars)
  try {
    const res = await axios.post(`${BASE_URL}/auth/register-student`, {
      fullName: 'Test Short',
      email: `short-${Date.now()}@test.com`,
      grade: 'Grade 1',
      password: 'Short1!'
    });
    recordResult('6.1 Rejects registration password shorter than 8 chars', false, 400, res.status);
  } catch (err: any) {
    const passed = err.response?.status === 400;
    recordResult('6.1 Rejects registration password shorter than 8 chars', passed, 400, err.response?.status || 0);
  }

  // No uppercase
  try {
    const res = await axios.post(`${BASE_URL}/auth/register-student`, {
      fullName: 'Test NoUpper',
      email: `noupper-${Date.now()}@test.com`,
      grade: 'Grade 1',
      password: 'nouppercase123!'
    });
    recordResult('6.2 Rejects registration password without uppercase', false, 400, res.status);
  } catch (err: any) {
    const passed = err.response?.status === 400;
    recordResult('6.2 Rejects registration password without uppercase', passed, 400, err.response?.status || 0);
  }

  // No number or symbol
  try {
    const res = await axios.post(`${BASE_URL}/auth/register-student`, {
      fullName: 'Test NoSymbol',
      email: `nosymbol-${Date.now()}@test.com`,
      grade: 'Grade 1',
      password: 'NoSymbolOrNumber'
    });
    recordResult('6.3 Rejects registration password without number or symbol', false, 400, res.status);
  } catch (err: any) {
    const passed = err.response?.status === 400;
    recordResult('6.3 Rejects registration password without number or symbol', passed, 400, err.response?.status || 0);
  }

  // -------------------------------------------------------------
  // TEST 7: ZERO PLAINTEXT CREDENTIAL LEAKAGE IN API RESPONSES
  // -------------------------------------------------------------
  console.log('\n--- 7. Testing Credential Sanitization in API Responses ---');

  try {
    const loginRes = await axios.post(`${BASE_URL}/auth/student/login`, {
      identifier: 'student@vijiskids.com',
      password: 'TestStudent123!'
    });
    const userObj = loginRes.data.user || {};
    const noPasswordLeak = !userObj.password && !userObj.passwordHash && !userObj._rawPassword && !userObj.allowedPasswords;
    recordResult('7.1 Login response strictly scrubs password, passwordHash, and credentials', noPasswordLeak, 200, loginRes.status);
  } catch (err: any) {
    recordResult('7.1 Login response strictly scrubs password, passwordHash, and credentials', false, 200, err.response?.status || 0, err.message);
  }

  // =============================================================
  // SUMMARY
  // =============================================================
  const total = results.length;
  const passedCount = results.filter(r => r.passed).length;
  const failedCount = total - passedCount;

  console.log('\n=================================================================');
  console.log(`TOTAL PHASE 3 TESTS: ${total}`);
  console.log(`PASSED:              ${passedCount}`);
  console.log(`FAILED:              ${failedCount}`);
  console.log('=================================================================');

  if (server) {
    server.close();
  }

  if (failedCount > 0) {
    process.exit(1);
  }
}

runPhase3AuthTests().catch((err) => {
  console.error('Phase 3 test suite fatal error:', err);
  process.exit(1);
});
