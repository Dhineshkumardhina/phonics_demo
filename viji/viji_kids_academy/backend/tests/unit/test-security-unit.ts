import { passwordPolicySchema } from '../../src/routes/auth.routes';
import { sanitizeAuditData } from '../../src/services/audit.service';
import { sanitizeString, sanitizeObject } from '../../src/middleware/sanitizer';
import { getCorsOptions } from '../../src/config/cors';
import { verifyPathSafety } from '../../src/middleware/fileSecurity';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string) {
  if (condition) {
    passed++;
    console.log(`  ✓ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name} ${detail ? `(${detail})` : ''}`);
    throw new Error(`Unit test failed: ${name}`);
  }
}

async function runUnitTests() {
  console.log('\n=== LAYER 1: UNIT SECURITY & DEFENSIVE LOGIC TESTS ===\n');

  // -------------------------------------------------------------------------
  // 1. Password Policy Schema Unit Tests (OWASP ASVS V2.1)
  // -------------------------------------------------------------------------
  console.log('--- 1. Password Policy Unit Tests ---');
  {
    // Too short
    assert(!passwordPolicySchema.safeParse('Abc1!').success, 'Rejects password < 8 characters');
    assert(!passwordPolicySchema.safeParse('1234567').success, 'Rejects 7 character password');

    // Missing uppercase
    assert(!passwordPolicySchema.safeParse('lowercase123!').success, 'Rejects password with no uppercase');

    // Missing lowercase
    assert(!passwordPolicySchema.safeParse('UPPERCASE123!').success, 'Rejects password with no lowercase');

    // Missing number or special character
    assert(!passwordPolicySchema.safeParse('NoNumbersOrSymbolsHere').success, 'Rejects password with letters only');

    // Valid passwords
    assert(passwordPolicySchema.safeParse('SecureAdmin#2026').success, 'Accepts valid strong password with symbol');
    assert(passwordPolicySchema.safeParse('TeacherPass123').success, 'Accepts valid strong password with number');
    assert(passwordPolicySchema.safeParse('P@ssw0rdCompliant!').success, 'Accepts complex password');
  }

  // -------------------------------------------------------------------------
  // 2. Secret Redaction Unit Tests (AuditService.sanitizeAuditData)
  // -------------------------------------------------------------------------
  console.log('\n--- 2. Secret Scrubbing Unit Tests ---');
  {
    const rawData = {
      userEmail: 'test@vka.com',
      password: 'PlaintextSuperSecretPassword123!',
      token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeakThisSignature',
      creditCard: '4111111111111111',
      cvv: '999',
      sessionCookie: 'connect.sid=s%3A1234567890',
      nested: {
        pin: '1234',
        userPasswordHash: '$2a$10$abcdefghijklmnopqrstuvwxyz1234567890abcdefghijklm',
        safeProperty: 'KeepMeIntact'
      }
    };

    const scrubbed = sanitizeAuditData(rawData);

    assert(scrubbed.userEmail === 'test@vka.com', 'Preserves legitimate non-sensitive email');
    assert(scrubbed.password === '[REDACTED]', 'Scrubs top-level password key');
    assert(scrubbed.token === '[REDACTED]', 'Scrubs auth token key');
    assert(scrubbed.creditCard === '[REDACTED]', 'Scrubs credit card key');
    assert(scrubbed.cvv === '[REDACTED]', 'Scrubs CVV key');
    assert(scrubbed.sessionCookie === '[REDACTED]', 'Scrubs session cookie key');
    assert(scrubbed.nested.pin === '[REDACTED]', 'Scrubs nested PIN');
    assert(scrubbed.nested.userPasswordHash === '[REDACTED]', 'Scrubs nested password hash');
    assert(scrubbed.nested.safeProperty === 'KeepMeIntact', 'Preserves nested safe properties');
  }

  // -------------------------------------------------------------------------
  // 3. Input Sanitization & Anti-XSS Unit Tests
  // -------------------------------------------------------------------------
  console.log('\n--- 3. Input Sanitizer Unit Tests ---');
  {
    const dirtyHtml = '<script>evil()</script>Welcome to Phonics';
    assert(sanitizeString(dirtyHtml) === 'Welcome to Phonics', 'Strips inline script tags');

    const iframeHtml = '<iframe src="evil.com"></iframe>Hello Students';
    assert(sanitizeString(iframeHtml) === 'Hello Students', 'Strips iframe injection');

    const jsProtocol = 'javascript:alert(1)';
    assert(sanitizeString(jsProtocol) === 'alert(1)', 'Strips javascript: pseudo-protocol');

    const nullByte = 'curriculum\0grade1.pdf';
    assert(sanitizeString(nullByte) === 'curriculumgrade1.pdf', 'Strips poison null byte');

    const objWithPrototype = {
      title: 'Valid Lesson',
      __proto__: { isAdmin: true },
      content: '<script>steal()</script>Real Content'
    };
    const cleanObj = sanitizeObject(objWithPrototype) as any;
    assert(cleanObj.title === 'Valid Lesson', 'Preserves clean properties in object');
    assert(cleanObj.content === 'Real Content', 'Recursively scrubs HTML scripts inside object');
    assert(!('isAdmin' in cleanObj && cleanObj.isAdmin === true), 'Prevents prototype pollution injection');
  }

  // -------------------------------------------------------------------------
  // 4. CORS Whitelisting Unit Tests
  // -------------------------------------------------------------------------
  console.log('\n--- 4. CORS Origin Whitelisting Unit Tests ---');
  {
    const options = getCorsOptions();
    const originFn = options.origin as (origin: string | undefined, callback: (err: any, allow?: any) => void) => void;

    // No origin (mobile app, server-to-server)
    originFn(undefined, (err, allow) => {
      assert(allow === true, 'Allows request with no origin (curl/server/native)');
    });

    // Whitelisted localhost Vite origin
    originFn('http://localhost:5173', (err, allow) => {
      assert(allow === true, 'Allows whitelisted frontend origin (localhost:5173)');
    });

    // Unauthorized origin
    originFn('https://malicious-phishing-site.com', (err, allow) => {
      assert(allow === false, 'Rejects non-whitelisted malicious origin');
    });
  }

  // -------------------------------------------------------------------------
  // 5. File Path Traversal Defense & Filename Sanitization Unit Tests
  // -------------------------------------------------------------------------
  console.log('\n--- 5. Path Traversal Safety Unit Tests ---');
  {
    const path = await import('path');
    const { UPLOAD_STORAGE_DIR, sanitizeFilename } = await import('../../src/middleware/fileSecurity');

    // Path traversal attacks relative to upload storage root
    assert(!verifyPathSafety(path.join(UPLOAD_STORAGE_DIR, '../../etc/passwd')), 'Rejects relative path traversal (../../)');
    assert(!verifyPathSafety(path.join(UPLOAD_STORAGE_DIR, '..\\..\\Windows\\System32')), 'Rejects Windows path traversal (..\\..\\)');
    assert(!verifyPathSafety('/absolute/system/path/file.pdf'), 'Rejects root path injection outside storage dir');
    assert(!verifyPathSafety(path.join(UPLOAD_STORAGE_DIR, 'sub/../../../secrets.env')), 'Rejects complex traversal sequence');

    // Legitimate generated storage keys inside storage dir
    assert(verifyPathSafety(path.join(UPLOAD_STORAGE_DIR, 'file-1234567890-abcdef123.pdf')), 'Allows legitimate storage key');
    assert(verifyPathSafety(path.join(UPLOAD_STORAGE_DIR, 'assignments/doc-12345.pdf')), 'Allows safe subfolder storage key');

    // Filename sanitizer unit tests
    assert(sanitizeFilename('../../etc/passwd') === 'passwd', 'sanitizeFilename eliminates path traversal prefixes');
    assert(sanitizeFilename('file\0bad.exe') === 'filebad.exe', 'sanitizeFilename strips null byte injection');
    assert(sanitizeFilename('My Phonics Lesson (1).pdf') === 'My_Phonics_Lesson__1_.pdf', 'sanitizeFilename replaces unsafe whitespace and symbols');
  }

  console.log('\n=============================================');
  console.log(`TOTAL UNIT TESTS: ${passed + failed}`);
  console.log(`PASSED:           ${passed}`);
  console.log(`FAILED:           ${failed}`);
  console.log('=============================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runUnitTests().catch((err) => {
  console.error('Fatal unit test error:', err);
  process.exit(1);
});
