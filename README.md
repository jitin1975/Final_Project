# TaskFlow — End-to-End Testing Project (CSE731 Software Testing)

**Team:** Revanth Puppala · Jitin Venkata Sai

TaskFlow is a full-stack task manager (**React + Express + Node.js + PostgreSQL**) together with an
automated **Playwright** test suite that covers registration/authentication, database-changing
CRUD workflows, the critical user journey, and negative/edge cases generated with two
client-side testing techniques: **bypass testing** and **session-data-based testing**.
Network failures, unauthorized access and form validation errors are all exercised.

> The tests are ordinary Playwright scripts. No AI agents or agentic testing frameworks are used.

---

## 1. Tech stack

| Layer | Technology |
|---|---|
| Web UI | React 19 + React Router, built with Vite |
| Application server | Node.js 20+, Express 4, JWT authentication (`jsonwebtoken`), `bcryptjs` password hashing |
| Database | PostgreSQL 14+ (accessed with `pg`) |
| Test automation | Playwright Test 1.63 (browser E2E + API tests), cross-browser |

## 2. Project structure

```
taskflow/
├── client/                 React front end (Vite dev server on :5173, proxies /api to :5001)
│   └── src/
│       ├── pages/          Login, Register, Dashboard, TaskForm
│       ├── components/     Navbar, Field, ProtectedRoute/GuestRoute
│       ├── api.js          fetch wrapper (network/server/401 handling)
│       ├── session.js      session data in localStorage (token + user)
│       └── validation.js   client-side form validation
├── server/                 Express REST API on :5001
│   └── src/
│       ├── routes/         auth.js (register/login/me), tasks.js (CRUD)
│       ├── middleware/     auth.js (JWT verification)
│       ├── validation.js   server-side validation
│       └── db.js           PostgreSQL pool + schema init
├── db/schema.sql           tables: users, tasks
├── tests/
│   ├── e2e/                browser tests (auth, tasks, workflow, bypass, session, network)
│   ├── api/                API tests (authorization, server-side validation, robustness)
│   ├── resilience/         DB-connection-loss test (run alone, after the main suite)
│   └── helpers/            fixtures, DB helper, global setup
├── docs/
│   ├── TEST_CASES.md       all test cases: preconditions, steps, expected/actual, status
│   ├── BUG_REPORTS.md      19 bug reports (found -> fixed -> verified)
│   ├── TEST_EXECUTION_SUMMARY.md  pass/fail statistics of every run
│   └── test-runs/          raw Playwright logs + JSON results (evidence)
├── playwright.config.js
└── docker-compose.yml      optional PostgreSQL via Docker
```

## 3. REST API

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | – | API + database status (200 / 503) |
| POST | `/api/auth/register` | – | Create account → `{ token, user }` |
| POST | `/api/auth/login` | – | Log in → `{ token, user }` |
| GET | `/api/auth/me` | Bearer | Current user |
| GET | `/api/tasks?status=&q=` | Bearer | List own tasks (filter / search) |
| POST | `/api/tasks` | Bearer | Create task |
| GET | `/api/tasks/:id` | Bearer | Get own task |
| PUT | `/api/tasks/:id` | Bearer | Update own task |
| DELETE | `/api/tasks/:id` | Bearer | Delete own task |

## 4. Installation

### Prerequisites
- **Node.js 20 or newer** (`node -v`)
- **PostgreSQL 14+** running on `localhost:5432` — either installed locally, or via Docker

### Step 1 – Get the code and install dependencies
```bash
git clone https://github.com/jitin1975/Final_Project.git
cd Final_Project
npm run install:all          # installs root (Playwright), server and client packages
npx playwright install       # downloads Chromium, Firefox and WebKit for Playwright
```
(Use `npx playwright install --with-deps` on Linux to also install system libraries.)

### Step 2 – Create the databases
**Option A – Docker:** `docker compose up -d` (creates `taskdb` and `taskdb_test`, user/password `postgres`/`postgres`).

**Option B – Local PostgreSQL:**
```bash
psql -U postgres -c "CREATE DATABASE taskdb;"
psql -U postgres -c "CREATE DATABASE taskdb_test;"
```
Tables are created automatically when the server starts (`db/schema.sql`).

If your PostgreSQL user/password is not `postgres`/`postgres`:
- copy `server/.env.example` → `server/.env` and edit `DATABASE_URL`
- copy `.env.test.example` → `.env.test` and edit `TEST_DATABASE_URL`

`JWT_SECRET` must be set in production (`NODE_ENV=production`); the server refuses to start without it.

## 5. Running the application
```bash
npm run dev
```
Open http://localhost:5173 — sign up, then add, edit, complete, filter and delete tasks.

## 6. Running the tests
Playwright starts the API (against **`taskdb_test`**) and the web app automatically, so stop
`npm run dev` first (ports 5001 and 5173 must be free).

```bash
npm test                     # api + Chromium + Firefox + WebKit, then the resilience test
npm run test:chromium        # api + Chromium + resilience (fastest)
npm run test:api             # API tests only
npm run test:chrome          # browser tests in an installed Google Chrome (optional)
npm run test:headed          # watch the browser while tests run
npm run report               # open the HTML report of the last run
```
The `resilience` test kills the API's database connections on purpose, so the scripts run it on its
own after the main suite (`playwright test --project=resilience --no-deps`).
Results are written to `playwright-report/` (HTML) and `test-results/results.json` (JSON); traces,
screenshots and videos are kept for failed tests.

## 7. What is tested (89 test cases)

| Spec file | Focus | Cases |
|---|---|---|
| `e2e/auth.spec.js` | Registration, login, logout, boundaries, duplicates | TC-AUTH-01 … 14 |
| `e2e/tasks.spec.js` | Create / edit / complete / delete / filter / search, DB verification | TC-TASK-01 … 12 |
| `e2e/workflow.spec.js` | Critical full journey; two-user data isolation | TC-WF-01, 02 |
| `e2e/bypass.spec.js` | **Bypass testing** – HTML form modification and request tampering | TC-BYP-01 … 07 |
| `e2e/session.spec.js` | **Session-data testing** – missing/tampered/expired/forged tokens, edited user data | TC-SES-01 … 09 |
| `e2e/network.spec.js` | Network failures – aborted requests, offline mode, 500/502, slow API, double submit | TC-NET-01 … 08 |
| `api/authz.spec.js` | Unauthorized access, IDOR between users, no password leak | TC-AUTHZ-01 … 05 |
| `api/validation.spec.js` | Server-side validation with the UI bypassed entirely | TC-VAL-01 … 20 |
| `e2e/robustness.spec.js` | Broken links, 404 page, invalid IDs in URL, API timeout, list consistency | TC-UI-01 … 03, TC-NET-09, TC-TASK-13 … 15 |
| `api/robustness.spec.js` | Invalid/out-of-range IDs, 413 payloads, odd bodies, wildcard search | TC-ROB-01 … 04 |
| `resilience/db-connection-loss.spec.js` | API survives dropped DB connections | TC-ROB-05 |

Final result: **148 / 148 executions passed** (Chromium + Chrome + API). See `docs/TEST_EXECUTION_SUMMARY.md`.
Firefox/WebKit are configured but were not executed in our environment (browser downloads blocked there).

Every test that changes data checks the PostgreSQL rows directly (`tests/helpers/db.js`), and every
browser test fails if the page logs a JavaScript error (custom `page` fixture in
`tests/helpers/fixtures.js`).

## 8. Report and presentation
`report/TaskFlow_Report.pdf` (LaTeX source `report/report.tex`, build with `pdflatex report.tex` inside `report/`)
and `report/TaskFlow_Presentation.pptx`.
