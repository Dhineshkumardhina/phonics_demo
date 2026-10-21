# Authorized Security Testing Guide (OWASP ZAP)

> **VIJI PHONICS ACADEMY**  
> Operational Guide for Dynamic Application Security Testing (DAST) and Access Control Verification.

---

## 1. Rules of Engagement & Authorization Notice

> [!CAUTION]
> **Strict Operational Boundaries:**
> 1. **Authorized Scope Only**: Security testing is authorized **ONLY** against local development environments (`http://localhost:3030`, `http://localhost:5000`) or designated, isolated staging infrastructure.
> 2. **Never Attack Production**: Do NOT execute active attack scanners, fuzzers, or volumetric tests against the live production site or live database.
> 3. **Never Attack Third Parties**: Third-party integrations (such as **Google Meet**, **Zoom**, **Razorpay**, **Stripe**, **Resend**, or public CDNs) are strictly **OUT OF SCOPE**. Do not send automated fuzzing payloads to external vendor APIs.
> 4. **Safe Testing Only**: Use non-destructive payloads designed to detect vulnerabilities (e.g. proof-of-concept string reflections, canary tokens) rather than data-destructive injections.

---

## 2. Architecture of the Testing Environment

```mermaid
flowchart TD
    subgraph Local Staging Environment
        FE["Frontend (React + Vite)\nhttp://localhost:3030"]
        BE["Backend API (Express + Prisma)\nhttp://localhost:5000"]
        DB[(Isolated Test Database\nPostgreSQL)]
        FE -->|/api proxy| BE
        BE --> DB
    end

    subgraph Security Assessment Tool
        ZAP["OWASP ZAP (Zed Attack Proxy)\nProxy: 127.0.0.1:8080"]
        ZAP -->|Passive & Active Scans| FE
        ZAP -->|Direct API Testing| BE
    end

    subgraph Out of Scope (Prohibited)
        TP1["Google Meet / Zoom"]
        TP2["Razorpay / Stripe Gateways"]
    end

    ZAP -.->|BLOCKED BY CONTEXT| TP1
    ZAP -.->|BLOCKED BY CONTEXT| TP2
```

---

## 3. Step 1: Configure the Staging/Test Environment

Before starting the applications, configure dedicated test settings to ensure safe testing without polluting development data.

### 3.1 Backend Environment Configuration
Create or update `backend/.env` with isolated staging variables:

```bash
# Port and Base Config
PORT=5000
NODE_ENV=development

# Dedicated Ephemeral / Staging Database (Do NOT point to production!)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/viji_staging_security?schema=public"

# Staging Secrets (Minimum 32 Characters)
JWT_SECRET="viji_staging_jwt_secret_key_minimum_32_chars_2026"
JWT_EXPIRES_IN="7d"

# Staging CORS: Allow Vite dev server and ZAP proxy
CORS_ORIGIN="http://localhost:3030,http://localhost:5173,http://127.0.0.1:3030"

# DAST Testing Mode Flags (Elevates rate limits for authorized scanner IP/token)
SECURITY_TEST_MODE=true
SECURITY_TEST_TOKEN=viji_zap_authorized_dast_token_2026
```

### 3.2 Initialize the Database Schema
Apply the schema migrations to your local test database:

```bash
npm --prefix backend run prisma:push
```

---

## 4. Step 2: Create Test Accounts for Each Role

The test environment must contain isolated identities across all roles to test both **vertical privilege escalation** (e.g., student accessing admin APIs) and **horizontal privilege escalation / IDOR** (e.g., Parent 1 accessing Parent 2's children).

Run the automated security test seed script:

```bash
npm run seed:security
```

### Seeded Test Accounts Matrix

| Role | Email | Password | Primary Purpose / Test Scope |
| :--- | :--- | :--- | :--- |
| **SUPER_ADMIN** | `admin@vijiskids.com` | `TestAdmin123!` | Global administration, fee management, audit log inspection |
| **TEACHER 1** | `sarah@vijiskids.com` | `TestTeacher123!` | Course 1 instructor; test course edit & assignment grading |
| **TEACHER 2** | `priya.teacher@vijiskids.com` | `TestTeacher123!` | Course 2 instructor; test cross-teacher editing (IDOR) |
| **PARENT 1** | `parent@vijiskids.com` | `TestParent123!` | Parent of Aarav (Student 1) & Ananya (Student 2) |
| **PARENT 2** | `parent2@vijiskids.com` | `TestParent123!` | Parent of Rohan (Student 3); test cross-parent child access (IDOR) |
| **STUDENT 1** | `student@vijiskids.com` | `TestStudent123!` | Child 1 of Parent 1; enrolled in Level 1 Phonics |
| **STUDENT 2** | `ananya@vijiskids.com` | `TestStudent123!` | Child 2 of Parent 1; enrolled in Level 2 Phonics |
| **STUDENT 3** | `student3@vijiskids.com` | `TestStudent123!` | Child 1 of Parent 2; test cross-student enrollment & submission isolation |

---

## 5. Step 3: Start the Backend Server

Start the backend in development/staging mode:

```bash
# From repository root
npm --prefix backend run dev

# Or from backend directory
cd backend && npm run dev
```

### Verify Backend Health
```bash
curl -i http://localhost:5000/api/health
```
Expected response:
```json
{"status":"healthy","timestamp":"2026-09-25T...","database":"connected"}
```

---

## 6. Step 4: Start the Frontend Application

Start the frontend Vite dev server:

```bash
npm run dev
```

The frontend will run at `http://localhost:3030`. The built-in proxy in `vite.config.ts` automatically routes `/api/*` requests to `http://localhost:5000`.

### Verify Access
Open a browser and navigate to:
- Frontend: `http://localhost:3030`
- Login Page: `http://localhost:3030/login`

---

## 7. Step 5: Run OWASP ZAP Against the Staging Environment

OWASP ZAP (Zed Attack Proxy) is an open-source DAST scanner. You can use either the **ZAP Desktop GUI** or **ZAP Docker CLI**.

### Option A: Using ZAP Desktop GUI (Recommended for Interactive Testing)

#### 1. Import the Pre-Configured Context
A tailored ZAP context file has been prepared in the repository:
[`zap/viji-phonics-context.context`](file:///zap/viji-phonics-context.context).

1. Open OWASP ZAP.
2. Click **File -> Import Context** and select `zap/viji-phonics-context.context`.
3. Verify the context includes:
   - In-Scope: `http://localhost:3030.*` and `http://localhost:5000/api.*`
   - Strict Exclusions: `https://meet.google.com.*`, `https://*.zoom.us.*`, `https://api.razorpay.com.*`, `https://api.stripe.com.*`

#### 2. Configure the Browser Proxy
1. In ZAP, click **Tools -> Options -> Local Proxies**.
2. Set port to `8080` (or click **Launch Browser** to use ZAP's pre-configured sandbox browser).
3. If using an external browser, configure proxy to `127.0.0.1:8080` and install ZAP's root CA certificate.

#### 3. Passive Scan & Spidering
Single Page Applications (React) require the **AJAX Spider** in addition to the traditional spider:
1. In ZAP, right-click the `http://localhost:3030` node in the **Sites** tree.
2. Select **Attack -> Spider...** (crawls standard HTML links).
3. Select **Attack -> AJAX Spider...** with Chrome Headless (executes React buttons, route transitions, and client-side navigation).

#### 4. Authenticated Scanning
To scan protected endpoints as each user role:
1. Log in through the ZAP browser as `admin@vijiskids.com`.
2. Browse through the admin dashboard, course management, student tables, and audit logs.
3. Repeat with `parent@vijiskids.com` and `student@vijiskids.com`.
4. ZAP will capture the `accessToken` and session cookies in its session store.

#### 5. Active Scan (Targeted DAST)
1. Right-click the in-scope context node `VIJI-PHONICS-STAGING`.
2. Select **Attack -> Active Scan...**.
3. Choose the **Default Policy** or customize scan rules:
   - Enable: Cross-Site Scripting (Reflected & Persistent), SQL Injection, Path Traversal, Command Injection, Insecure HTTP Headers, CORS misconfigurations.
   - Disable: Denial of Service / buffer overflow rules.
4. Add the custom scanner bypass header under **Tools -> Options -> Replacer**:
   - Match: (empty)
   - Replace Header: `x-security-test-token: viji_zap_authorized_dast_token_2026`
5. Click **Start Scan**.

---

### Option B: Using ZAP Docker (Headless / Automated Pipeline)

Run a fast baseline or API scan via official Docker container:

```bash
# 1. Baseline Passive Scan (Frontend)
docker run -t --network="host" ghcr.io/zaproxy/zaproxy:stable zap-baseline.py \
  -t http://localhost:3030 \
  -r zap-baseline-report.html

# 2. Targeted API Scan (Backend API Endpoints)
docker run -t --network="host" ghcr.io/zaproxy/zaproxy:stable zap-api-scan.py \
  -t http://localhost:5000/api \
  -f openapi \
  -r zap-api-report.html
```

---

## 8. Step 6: Review Findings & Triage

Once the scan completes, inspect the **Alerts** tab in ZAP. Alerts are categorized into:

- 🔴 **High Severity**: Direct exploitability (e.g., SQL Injection, Remote Code Execution, Stored XSS, IDOR allowing data deletion).
- 🟠 **Medium Severity**: Security misconfigurations (e.g., Reflected XSS, Missing Anti-CSRF on sensitive mutations, Broken Access Controls, Permissive CORS).
- 🟡 **Low Severity**: Defense-in-depth gaps (e.g., Missing `Permissions-Policy`, Cookie without `SameSite`, Information disclosure via headers).
- 🔵 **Informational**: Fingerprinting, timestamp disclosure, or framework version banners.

### Common Findings Triage Checklist

| ZAP Alert | Typical Cause | False Positive or True Problem? |
| :--- | :--- | :--- |
| **Absence of Anti-CSRF Tokens** | API uses Bearer JWT tokens in `Authorization` header | **False Positive**: API endpoints using stateless Bearer tokens with strict JSON content-types are immune to browser standard form CSRF. |
| **Cross-Domain Misconfiguration (CORS)** | Local dev wildcard or localhost origin | **Inspect**: Verify that only approved staging/production domains are allowed, never `*` with credentials. |
| **Cookie Without Secure Flag** | Local testing running over `http://` | **Expected in local dev**: Must verify that in production (`NODE_ENV=production`), `secure: true` is strictly enforced. |
| **Directory Browsing / Path Traversal** | File download endpoint query parameters | **True Problem if vulnerable**: Verify `fileSecurity.ts` validates paths against traversal (`../`). |

---

## 9. Step 7: Fix Vulnerabilities

When a real vulnerability is identified, apply defensive remediations according to the project's security architecture:

### 1. Missing Security Headers
- Edit [`backend/src/middleware/securityHeaders.ts`](file:///backend/src/middleware/securityHeaders.ts).
- Verify Helmet configuration includes CSP, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY`.

### 2. Cross-Site Scripting (XSS)
- Backend: Ensure input is scrubbed via [`backend/src/middleware/sanitizer.ts`](file:///backend/src/middleware/sanitizer.ts).
- Frontend: Never use `dangerouslySetInnerHTML`. Always render untrusted content via standard React JSX bindings (which encode HTML entities by default).

### 3. IDOR / Broken Object-Level Authorization
- Verify the controller enforces resource ownership:
  ```ts
  // Example IDOR Defense Pattern:
  const student = await prisma.student.findFirst({
    where: { id: studentId, parentId: requestingParent.id }
  });
  if (!student) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  ```

### 4. Path Traversal & Unrestricted File Uploads
- Check [`backend/src/middleware/fileSecurity.ts`](file:///backend/src/middleware/fileSecurity.ts).
- Ensure file storage keys use UUIDs or `sanitizeFilename()`, and verify MIME magic bytes.

---

## 10. Step 8: Re-Run the Scan & Verify Fixes

After applying code fixes:
1. Recompile and restart the backend:
   ```bash
   npm --prefix backend run build
   npm --prefix backend run dev
   ```
2. In ZAP, right-click the specific flagged URL in the **Sites** tree.
3. Select **Attack -> Active Scan...** -> **Run scan on selected node only**.
4. Confirm the alert disappears from the **Alerts** tab.
5. Export a clean compliance report:
   - Click **Report -> Generate Report...**
   - Format: `HTML Report`
   - Save to: `reports/zap-security-audit-report.html`.

---

## 11. Security Testing Quick Reference

```bash
# 1. Reset & Seed Security Test Database
npm run seed:security

# 2. Start Backend (Port 5000)
npm --prefix backend run dev

# 3. Start Frontend (Port 3030)
npm run dev

# 4. Run Local Unit Security & IDOR Suites
npm run test:all

# 5. Run ZAP Baseline (Docker)
docker run -t --network="host" ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t http://localhost:3030 -r baseline.html
```
