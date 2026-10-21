import { spawn } from 'child_process';
import path from 'path';

interface SuiteResult {
  suiteName: string;
  command: string;
  exitCode: number;
  durationMs: number;
  output: string;
}

const testSuites = [
  {
    name: 'Unit Tests: Security, Sanitization & Password Policies',
    file: 'tests/unit/test-security-unit.ts'
  },
  {
    name: 'Integration Tests: Security Hardening & OWASP Top 10 Standards',
    file: 'tests/test-security-hardening-suite.ts'
  },
  {
    name: 'Multi-Tenant IDOR, BOLA & Cross-User Isolation Matrix',
    file: 'tests/test-idor-matrix-suite.ts'
  },
  {
    name: 'Audit Logging & Compliance Verification Suite',
    file: 'tests/test-audit-suite.ts'
  },
  {
    name: 'Production Auth, Direct API & Anti-Enumeration Security Suite',
    file: 'tests/test-production-auth-flow.ts'
  },
  {
    name: 'Attendance Management, Roster BOLA & Progress Suite',
    file: 'tests/test-attendance-suite.ts'
  },
  {
    name: 'Phase 3: Zero-Trust Authentication Security Suite',
    file: 'tests/test-phase3-auth-security.ts'
  },
  {
    name: 'Phase 4: Serverless Session Persistence & Receipt Storage Suite',
    file: 'tests/test-phase4-serverless-storage.ts'
  },
  {
    name: 'Phase 5: Payment Webhook Hardening & Integrity Suite',
    file: 'tests/test-phase5-webhook-security.ts'
  },
  {
    name: 'Academy Payment Registration & Proof Upload Security Suite',
    file: 'tests/test-academy-registration-payment.ts'
  }
];

function runSuite(suite: { name: string; file: string }): Promise<SuiteResult> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    console.log(`\n================================================================================`);
    console.log(`🚀 RUNNING: ${suite.name}`);
    console.log(`   Script:  ${suite.file}`);
    console.log(`================================================================================\n`);

    const isWindows = process.platform === 'win32';
    const npxCmd = isWindows ? 'npx.cmd' : 'npx';
    const child = spawn(npxCmd, ['tsx', suite.file], {
      cwd: path.resolve(__dirname, '..'),
      env: process.env,
      stdio: 'inherit',
      shell: isWindows
    });

    child.on('close', (code) => {
      const durationMs = Date.now() - startTime;
      resolve({
        suiteName: suite.name,
        command: `npx tsx ${suite.file}`,
        exitCode: code ?? 1,
        durationMs,
        output: ''
      });
    });

    child.on('error', (err) => {
      console.error(`Failed to launch suite: ${err.message}`);
      resolve({
        suiteName: suite.name,
        command: `npx tsx ${suite.file}`,
        exitCode: 1,
        durationMs: Date.now() - startTime,
        output: err.message
      });
    });
  });
}

async function runAll() {
  const overallStart = Date.now();
  console.log('\n================================================================================');
  console.log('🛡️ VIJI PHONICS ACADEMY - COMPREHENSIVE AUTOMATED TEST HARNESS');
  console.log('================================================================================');

  const results: SuiteResult[] = [];

  for (const suite of testSuites) {
    const result = await runSuite(suite);
    results.push(result);

    if (result.exitCode !== 0) {
      console.error(`\n❌ SUITE FAILED: ${suite.name} (Exit Code: ${result.exitCode})`);
      break; // Fail-fast on regression
    }
  }

  const overallDuration = ((Date.now() - overallStart) / 1000).toFixed(2);
  const totalSuites = results.length;
  const passedSuites = results.filter((r) => r.exitCode === 0).length;
  const failedSuites = totalSuites - passedSuites;

  console.log('\n================================================================================');
  console.log('📊 TEST HARNESS SUMMARY REPORT');
  console.log('================================================================================');

  for (const r of results) {
    const statusIcon = r.exitCode === 0 ? '✅ PASS' : '❌ FAIL';
    console.log(`  ${statusIcon}  [${(r.durationMs / 1000).toFixed(2)}s] ${r.suiteName}`);
  }

  console.log('--------------------------------------------------------------------------------');
  console.log(`Suites Evaluated: ${totalSuites} / ${testSuites.length}`);
  console.log(`Passed Suites:    ${passedSuites}`);
  console.log(`Failed Suites:    ${failedSuites}`);
  console.log(`Total Wall Clock: ${overallDuration}s`);
  console.log('================================================================================\n');

  if (failedSuites === 0 && passedSuites === testSuites.length) {
    console.log('🎉 ALL AUTOMATED TEST SUITES PASSED WITH ZERO FAILURES!\n');
    process.exit(0);
  } else {
    console.error('💥 TEST HARNESS REPORTED FAILURES.\n');
    process.exit(1);
  }
}

runAll().catch((err) => {
  console.error('Fatal test harness execution error:', err);
  process.exit(1);
});
