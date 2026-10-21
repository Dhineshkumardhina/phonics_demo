# DevSecOps & Security Engineering Guide

> **VIJI PHONICS ACADEMY**  
> Continuous Security, Automated Testing, and Supply-Chain Hardening Architecture.

---

## 1. DevSecOps Overview & Security Architecture

VIJI PHONICS ACADEMY adheres to a **Shift-Left DevSecOps** model. Security controls, vulnerability scanning, static application security testing (SAST), dependency auditing, secret scanning, and automated permission tests run continuously at every phase of the software delivery lifecycle.

```mermaid
flowchart LR
    A[Local Developer Machine] -->|Pre-commit / npm audit| B(Local Checks)
    B -->|git push / PR| C[GitHub Actions CI]
    subgraph CI Pipeline
        C1[Secret Scanning - Gitleaks]
        C2[Dependency Audit - npm audit]
        C3[AST Security Linting - ESLint]
        C4[Strict TypeScript Typecheck]
        C5[Unit & Defensive Security Tests]
        C6[CodeQL SAST Analysis]
        C7[Production Build Verification]
    end
    C --> C1 & C2 & C3 & C4 & C5 & C6 & C7
    C1 & C2 & C3 & C4 & C5 & C6 & C7 -->|Pass| D[Ready for Staging / Production]
```

### Security Pillars
1. **Static Analysis & Security Linting**: ESLint with `eslint-plugin-security` identifies dangerous regular expressions, prototype pollution, unsafe file system operations, and eval-like constructs.
2. **Strict TypeScript Compilation**: `"strict": true` enforced across both frontend (`tsconfig.app.json`) and backend (`backend/tsconfig.json`) to eliminate `any` leaks, null-pointer dereferences, and implicit type coercions.
3. **Automated Secret Scanning**: Gitleaks runs on every pull request and push to prevent committing API keys, tokens, or private certificates.
4. **Supply Chain Defense**: Weekly automated dependency upgrades via Dependabot, with CI failing on any High or Critical severity vulnerabilities (`npm audit --audit-level=high`).
5. **CodeQL SAST Engine**: GitHub's CodeQL scans for deep semantic data-flow issues, cross-site scripting (XSS), SQL/NoSQL injection, and authentication bypasses.
6. **Defensive Testing**: Automated suites test IDOR, RBAC boundary enforcement, path traversal defenses, input sanitization, and secret scrubbing.

---

## 2. Local Developer Security Commands

Developers **must** execute these security checks locally before opening a pull request or pushing code to branches.

### Quick Reference Matrix

| Goal | Command | Description |
| :--- | :--- | :--- |
| **All-in-One Security Check** | `npm run audit && npm run lint && npm run typecheck && npm run test:all` | Complete local validation pipeline |
| **Dependency Security Audit** | `npm run audit` | Scans root and backend for high/critical vulnerabilities |
| **Security AST Linting** | `npm run lint:security` | Executes `eslint-plugin-security` rules across root and backend |
| **Full Linting** | `npm run lint` | Runs `oxlint` (fast) + `eslint` security analysis |
| **Strict Typecheck** | `npm run typecheck` | Strict compilation for both frontend and backend (`tsc --noEmit`) |
| **Unit & Defensive Tests** | `npm run test:all` | Executes Vitest (frontend) + backend security unit suite |
| **Frontend Tests** | `npm test` | Runs Vitest security unit tests |
| **Backend Security Tests** | `npm --prefix backend run test:security` | Hardening & defensive controls suite |
| **IDOR Matrix Tests** | `npm --prefix backend run test:idor` | Validates student/parent/teacher access barriers |
| **Production Build** | `npm run build` | Builds frontend bundle and compiles backend TS |

---

## 3. Step-by-Step Developer Workflows

### 3.1 Running Dependency Audits

To audit installed third-party libraries for known vulnerabilities (CVEs):

```bash
# Run audit across both frontend and backend
npm run audit

# Or run individually:
npm audit --audit-level=high
npm --prefix backend audit --audit-level=high
```

> [!IMPORTANT]
> If a high-severity vulnerability is reported:
> 1. Check whether a non-breaking version patch exists (`npm audit fix`).
> 2. For nested dependencies with breaking parent constraints, configure selective overrides in `package.json` under `"overrides"` (as done for `deepmerge-ts`).
> 3. Verify that all test suites pass after any update.

### 3.2 Running ESLint Security Rules

ESLint is configured via `eslint.config.js` with `eslint-plugin-security` and `typescript-eslint`:

```bash
# Run security-specific linting on both frontend and backend source files
npm run lint:security
```

Key rules enforced:
- `security/detect-eval-with-expression`: Disallows `eval()` or dynamic code execution.
- `security/detect-non-literal-fs-filename`: Detects unsafe file system access paths.
- `security/detect-unsafe-regex`: Flags regular expressions vulnerable to ReDoS (Regular Expression Denial of Service).
- `security/detect-buffer-noassert`: Prevents unvalidated buffer operations.
- `security/detect-pseudoRandomBytes`: Prohibits weak pseudo-random generation for cryptographic contexts.
- `no-script-url` & `no-implied-eval`: Disallows `javascript:` pseudo-protocols and implicit evals.

### 3.3 Running Strict TypeScript Checks

TypeScript strict mode is enabled across the entire workspace:

```bash
# Run strict type checking for both root and backend
npm run typecheck
```

- In `tsconfig.app.json`: `"strict": true`
- In `backend/tsconfig.json`: `"strict": true`
- This ensures `strictNullChecks`, `noImplicitAny`, `strictBindCallApply`, `strictFunctionTypes`, and `strictPropertyInitialization`.

### 3.4 Running Automated Security & IDOR Suites

```bash
# 1. Run quick unit & defense tests (runs in memory, no DB required)
npm run test:all

# 2. Run backend integration security suites (requires local DB or Docker)
npm --prefix backend run test:security
npm --prefix backend run test:idor
npm --prefix backend run test:audit
```

---

## 4. Local Secret Scanning with Gitleaks

To ensure credentials, private keys, or API tokens never enter git history, developers can run **Gitleaks** locally:

### Installation
- **macOS / Linux**: `brew install gitleaks`
- **Windows**: `scoop install gitleaks` or `winget install Gitleaks.Gitleaks`
- **Docker**: `docker run -v ${PWD}:/path zricethezav/gitleaks:latest dir /path`

### Running Gitleaks Locally
```bash
# Scan git history and staged files
gitleaks detect --config=.gitleaks.toml --verbose

# Scan uncommitted working tree changes
gitleaks protect --config=.gitleaks.toml --verbose --staged
```

The repository includes a custom [`.gitleaks.toml`](file:///.gitleaks.toml) configuration that allows harmless mock unit-test fixtures while strictly blocking real private keys, AWS tokens, database passwords, or JWT secrets.

---

## 5. GitHub Actions CI/CD Pipeline

The CI workflow is configured in [`.github/workflows/ci.yml`](file:///.github/workflows/ci.yml). It triggers on all pushes and pull requests to `main`, `master`, and `develop`.

### Pipeline Stages

```
┌─────────────────────────────────────────────────────────────┐
│                   GitHub Actions Pipeline                   │
├─────────────────┬─────────────────────────┬─────────────────┤
│  1. Secret Scan │ 2. Audit & ESLint       │ 3. Typecheck    │
│  - Gitleaks     │ - npm audit --high      │ - tsc -b        │
│  - Commit tree  │ - eslint-security       │ - backend tsc   │
├─────────────────┼─────────────────────────┼─────────────────┤
│  4. Test Suite  │ 5. CodeQL Scan (SAST)   │ 6. Build        │
│  - Vitest       │ - JS / TS engine        │ - vite build    │
│  - Unit Security│ - Security extended     │ - backend build │
│  - Postgres DB  │ - Weekly schedule       │ - Production OK │
└─────────────────┴─────────────────────────┴─────────────────┘
```

### Pipeline Failure Criteria
The pipeline **immediately fails and blocks merging** if:
1. Gitleaks detects any leaked secret, private key, or password.
2. `npm audit` finds any High or Critical severity vulnerability.
3. ESLint reports security rule violations.
4. TypeScript emits any type mismatch or strict checking error.
5. Any unit test, security test, or IDOR barrier test fails.
6. Frontend or backend production builds fail to compile.

---

## 6. Secret Management & GitHub Actions Log Security

### Critical Rules for Pipeline Security
1. **Never print or echo environment variables or secrets**:
   - Do NOT use `echo $SECRET` or `printenv` in workflow scripts.
   - Use GitHub Actions secrets: `${{ secrets.MY_SECRET }}`.
2. **Automatic Secret Masking**:
   - GitHub Actions automatically masks secrets configured in repository settings. Any accidental string match in stdout/stderr will appear as `***`.
3. **Use Ephemeral Test Credentials in CI**:
   - The CI test job spins up an isolated Docker container (`postgres:16-alpine`) with disposable, non-production test credentials (`POSTGRES_USER: test_user`).
   - Production database URLs and real provider tokens are **never** used during testing.
4. **Required Repository Secrets in GitHub Settings**:
   When configuring staging/production deployment workflows, provide:
   - `DATABASE_URL`: Production PostgreSQL connection string (SSL required).
   - `JWT_SECRET`: High-entropy 256-bit secret string (min 32 characters).
   - `PAYMENT_WEBHOOK_SECRET`: Webhook verification secret.
   - `CORS_ORIGIN`: Approved production origins (e.g. `https://vijiphonics.com`).

---

## 7. Dependabot & Automated Vulnerability Management

Dependabot is configured in [`.github/dependabot.yml`](file:///.github/dependabot.yml) with:
- **Root (Frontend) Ecosystem**: Scanned weekly for npm package updates.
- **Backend Ecosystem**: Scanned weekly for backend server dependencies.
- **GitHub Actions**: Scanned weekly to keep all action runners (`actions/checkout`, `setup-node`, `codeql-action`) on their latest hardened releases.
- **Automated PR Labeling**: Pull requests are labeled with `security` and categorized into production vs. development groups for streamlined review.

---

## 8. CodeQL Static Application Security Testing (SAST)

CodeQL is configured in [`.github/workflows/codeql.yml`](file:///.github/workflows/codeql.yml):
- Runs on push, pull requests, and on a weekly cron schedule (`Mondays at 02:30 UTC`).
- Analyzes `javascript-typescript` using the `security-extended` and `security-and-quality` query suites.
- Results appear in the GitHub repository's **Security -> Code scanning alerts** tab with direct line-by-line remediation recommendations.
