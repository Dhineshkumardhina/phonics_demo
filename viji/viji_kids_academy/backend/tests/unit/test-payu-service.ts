import crypto from 'crypto';
import { PayUService } from '../../src/services/payu.service';

console.log('\n========================================================================');
console.log('💳 PAYU SERVICE UNIT & CRYPTOGRAPHIC HASH VERIFICATION TESTS');
console.log('========================================================================\n');

let passed = 0;
let failed = 0;

function assert(name: string, condition: boolean, details?: string) {
  if (condition) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${name}${details ? ` (${details})` : ''}`);
  }
}

// 1. Request Hash Formula Test
// Sequence: key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||salt
{
  const testKey = 'eTrMqW';
  const testSalt = 'j2XFsLPlHgOlmwAhVFvc2ofKFuf6t5UI';
  const payload = {
    key: testKey,
    txnid: 'txn_test_12345',
    amount: '99.00',
    productinfo: 'Phonics Book',
    firstname: 'John',
    email: 'john@example.com',
    udf1: 'book-1',
    udf2: 'NOTE',
    udf3: '9876543210',
    udf4: '',
    udf5: '',
  };

  const manualString = `${testKey}|${payload.txnid}|${payload.amount}|${payload.productinfo}|${payload.firstname}|${payload.email}|book-1|NOTE|9876543210||||||||${testSalt}`;
  const expectedHash = crypto.createHash('sha512').update(manualString).digest('hex');

  const generatedHash = PayUService.generateHash(payload, testSalt);

  assert('Request SHA-512 Hash calculation matches exact 16-pipe PayU specification', generatedHash === expectedHash);
}

// 2. Reverse Response Hash Formula Test
// Sequence: salt|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
{
  const testKey = 'eTrMqW';
  const testSalt = 'j2XFsLPlHgOlmwAhVFvc2ofKFuf6t5UI';
  const responseData = {
    key: testKey,
    txnid: 'txn_test_12345',
    amount: '99.00',
    productinfo: 'Phonics Book',
    firstname: 'John',
    email: 'john@example.com',
    status: 'success',
    udf1: 'book-1',
    udf2: 'NOTE',
    udf3: '9876543210',
    udf4: '',
    udf5: '',
    hash: '',
  };

  const manualResponseString = `${testSalt}|success||||||||9876543210|NOTE|book-1|john@example.com|John|Phonics Book|99.00|txn_test_12345|${testKey}`;
  responseData.hash = crypto.createHash('sha512').update(manualResponseString).digest('hex');

  const isValid = PayUService.verifyResponseHash(responseData, testSalt);
  assert('Response Reverse Hash verification validates correct signature', isValid);

  // Negative test: Tampered amount
  const tampered = { ...responseData, amount: '10.00' };
  const isTamperedValid = PayUService.verifyResponseHash(tampered, testSalt);
  assert('Response Reverse Hash rejects tampered parameters', !isTamperedValid);
}

console.log('\n========================================================================');
console.log(`TOTAL PAYU TESTS: ${passed + failed}`);
console.log(`PASSED:           ${passed}`);
console.log(`FAILED:           ${failed}`);
console.log('========================================================================\n');

process.exit(failed > 0 ? 1 : 0);
