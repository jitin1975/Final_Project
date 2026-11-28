# TaskFlow - Test Case Catalogue

Generated from the Playwright test sources and the recorded result files in `docs/test-runs/`.
"Actual result" is the observed outcome of the **final run (Run 5)**: every assertion listed under
"Expected result" is checked by the test code. Browser tests ran on Chromium and Google Chrome;
the status column shows both. "Audit run" is the result before the audit fixes (Run 3).


## Registration & authentication  (`tests/e2e/auth.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-AUTH-01 | No session (fresh browser context) | Open /register; fill name, email, password, confirm; click Sign up | Redirect to /, welcome flash, name in navbar, empty state; users row exists with bcrypt hash (not plain password) | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-02 | No session (fresh browser context) | Open /register; click Sign up with all fields empty | Required-field errors for name, email, password; no POST /api/auth/register sent; stays on /register | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-03 | No session (fresh browser context) | Submit register form with 5 invalid emails (plainaddress, user@, @example.com, user@example, "a b@x.com") | "Enter a valid email address" for each | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-04 | No session (fresh browser context) | Register with 7-char password, then 8-char password | 7 chars rejected ("at least 8 characters"); 8 chars accepted and redirected to / | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-05 | No session (fresh browser context) | Register with password "onlyletters" | "must contain at least one letter and one number" | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-06 | No session (fresh browser context) | Register with confirm password different from password | "Passwords do not match" | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-07 | Registered user exists | Register again with the same email | 409 message "An account with this email already exists"; still one users row | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-08 | Registered user exists | Register with the same email in UPPER CASE | Rejected as duplicate; still one users row | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-09 | Registered user exists | Log in with valid credentials | Dashboard shown, navbar shows name, JWT stored in localStorage | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-10 | Registered user exists | Log in with wrong password, then with unknown email | Same generic "Invalid email or password" both times; stays on /login | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-11 | Registered user exists | Log in with the email in UPPER CASE | Login succeeds | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-12 | Registered user, logged in (session in localStorage), on dashboard | Click Log out; press Back; open / | Token removed; Back and / both end on /login | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-13 | Registered user, logged in (session in localStorage), on dashboard | Reload page; open /login | Still logged in after reload; /login redirects to / | As expected - all assertions passed | Pass | Pass |
| TC-AUTH-14 | Registered user, logged in (session in localStorage), on dashboard | Open /login (redirected to /), click Log out, wait 0.5 s | Login page shown, URL stays /login, no console errors | As expected - all assertions passed | Pass | Pass |

## Task CRUD & database updates  (`tests/e2e/tasks.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-TASK-01 | Registered user, logged in (session in localStorage), on dashboard (new user) | Look at dashboard | Empty-state message shown | As expected - all assertions passed | Pass | Pass |
| TC-TASK-02 | Registered user, logged in (session in localStorage), on dashboard | New task; fill title, description, priority high, due date +3 days; Create | Flash "Task created"; 1 card with correct title/priority/due date; matching tasks row in DB | As expected - all assertions passed | Pass | Pass |
| TC-TASK-03 | Registered user, logged in (session in localStorage), on dashboard | New task; submit empty title, then "     " | "Title is required" both times; no POST sent | As expected - all assertions passed | Pass | Pass |
| TC-TASK-04 | Registered user, logged in (session in localStorage), on dashboard | Type 101 characters into Title; Create | Input holds exactly 100 chars (maxlength); task saved with 100-char title | As expected - all assertions passed | Pass | Pass |
| TC-TASK-05 | Registered user, logged in (session in localStorage), on dashboard | Set due date yesterday and submit; then today and submit | Yesterday rejected ("cannot be in the past"); today accepted | As expected - all assertions passed | Pass | Pass |
| TC-TASK-06 | Registered user, logged in (session in localStorage), on dashboard | Create tasks titled &lt;img src=x onerror=alert(1)>, Robert'); DROP TABLE tasks;--, unicode/emoji | Titles shown literally; no alert dialog; 3 rows in DB (table intact) | As expected - all assertions passed | Pass | Pass |
| TC-TASK-07 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Edit: change title, status in_progress, priority low; Save | Flash "Task updated"; list updated; DB row updated and updated_at increased | As expected - all assertions passed | Pass | Pass |
| TC-TASK-08 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Click Mark done, then Reopen | Status Done then To do in UI and DB | As expected - all assertions passed | Pass | Pass |
| TC-TASK-09 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Click Delete and Cancel dialog; click Delete and OK | Cancel keeps card and row; OK removes card and row, flash "Task deleted" | As expected - all assertions passed | Pass | Pass |
| TC-TASK-10 | Registered user, logged in (session in localStorage), on dashboard; task with due date 2 days ago (seeded in DB) | Reload; click Mark done | "(overdue)" shown; task can still be marked done; DB status done | As expected - all assertions passed | Pass | Pass |
| TC-TASK-11 | Registered user, logged in (session in localStorage), on dashboard; 3 tasks with different statuses | Filter Done; search "TESTING"; search "no-such-task" | Filter shows 1; case-insensitive description search shows 1; no match shows empty state | As expected - all assertions passed | Pass | Pass |
| TC-TASK-12 | Registered user, logged in (session in localStorage), on dashboard | Create task; reload; log out and log in again | Task present after reload and after re-login | As expected - all assertions passed | Pass | Pass |

## UI robustness & navigation  (`tests/e2e/robustness.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-UI-01 | No session (fresh browser context) | Open /this/page/does/not/exist; click "Go to my tasks" | "Page not found" page; link leads to /login | As expected - all assertions passed | Fail | Pass |
| TC-UI-02 | Registered user exists | Click every link: Create an account, Log in, Sign up, navbar Log in, New task, Cancel, TaskFlow brand | Each link opens the expected page | As expected - all assertions passed | Pass | Pass |
| TC-UI-03 | Registered user, logged in (session in localStorage), on dashboard | Open /tasks/abc/edit, /tasks/999999/edit, /tasks/99999999999/edit; click Back | "Task not found" each time, no error banner; Back returns to dashboard | As expected - all assertions passed | Fail | Pass |
| TC-NET-09 | Registered user, logged in (session in localStorage), on dashboard | Install fake clock; make GET /api/tasks never answer; open /; advance 20 s | Timeout message "server took too long"; loading indicator gone | As expected - all assertions passed | Fail | Pass |
| TC-TASK-13 | Registered user, logged in (session in localStorage), on dashboard; 2 todo tasks | Filter "To do"; Mark done on one | Flash shown; done task disappears from "To do" list | As expected - all assertions passed | Fail | Pass |
| TC-TASK-14 | Registered user, logged in (session in localStorage), on dashboard | Create task; reload page | "Task created" not shown again after reload | As expected - all assertions passed | Fail | Pass |
| TC-TASK-15 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Delete the task via API (other tab); then click Delete in UI | Card removed, flash "Task was already deleted", no error banner | As expected - all assertions passed | Fail | Pass |

## Critical workflows  (`tests/e2e/workflow.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-WF-01 | No session (fresh browser context) | Register; create 3 tasks; edit one; mark one done; filter done/todo; delete one; log out; log in | Each step reflected in UI; after re-login 2 tasks remain; DB holds exactly the expected titles/statuses | As expected - all assertions passed | Pass | Pass |
| TC-WF-02 | Two separate browser contexts | Two users register and each creates a task; both reload | Each user sees only their own task | As expected - all assertions passed | Pass | Pass |

## Bypass testing (browser)  (`tests/e2e/bypass.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-BYP-01 | Registered user, logged in (session in localStorage), on dashboard | Remove maxlength from Title in DOM; type 150 chars; Create | Server 400, field error "at most 100 characters"; stays on form; no DB row | As expected - all assertions passed | Pass | Pass |
| TC-BYP-02 | Registered user, logged in (session in localStorage), on dashboard | Inject &lt;option value="urgent"> into Priority; select it; Create | Field error "Priority must be low, medium or high"; no DB row | As expected - all assertions passed | Pass | Pass |
| TC-BYP-03 | Registered user, logged in (session in localStorage), on dashboard | Remove maxlength from Description; enter 600 chars; Create | Field error "at most 500 characters"; no DB row | As expected - all assertions passed | Pass | Pass |
| TC-BYP-04 | Registered user, logged in (session in localStorage), on dashboard | Intercept POST and replace title with "     " after client validation; Create | Field error "Title is required"; no DB row | As expected - all assertions passed | Pass | Pass |
| TC-BYP-05 | Registered user, logged in (session in localStorage), on dashboard | Intercept POST and replace dueDate with 10 days ago | Field error "Due date cannot be in the past"; no DB row | As expected - all assertions passed | Pass | Pass |
| TC-BYP-06 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Intercept PUT and set status "archived" | Field error on status; DB row unchanged | As expected - all assertions passed | Pass | Pass |
| TC-BYP-07 | No session (fresh browser context) | Intercept register request: email "not-an-email", password "123" | "Validation failed" with email and password field errors; no user created | As expected - all assertions passed | Pass | Pass |

## Session-data-based testing  (`tests/e2e/session.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-SES-01 | No session (fresh browser context) | Open /, /tasks/new, /tasks/1/edit | Each redirects to /login | As expected - all assertions passed | Pass | Pass |
| TC-SES-02 | Registered user exists | Put token with altered signature in localStorage; open / | Redirect to /login?expired=1 with message; token and user removed | As expected - all assertions passed | Pass | Pass |
| TC-SES-03 | Registered user exists | Put expired JWT (exp in the past) in localStorage; open / | Same as TC-SES-02 | As expected - all assertions passed | Pass | Pass |
| TC-SES-04 | Victim user with a task | Forge JWT for victim id signed with wrong secret; open / | Redirect to login; victim task never shown | As expected - all assertions passed | Pass | Pass |
| TC-SES-05 | Registered user exists; another user with a task | Overwrite localStorage "user" with other user id/name; open / | Only own tasks shown | As expected - all assertions passed | Pass | Pass |
| TC-SES-06 | Registered user exists with session | Delete the user row from DB; open / | Redirect to login with expired message | As expected - all assertions passed | Pass | Pass |
| TC-SES-07 | Registered user exists with session | Set localStorage "user" to invalid JSON; open / | Dashboard still renders (no crash) | As expected - all assertions passed | Pass | Pass |
| TC-SES-08 | Registered user, logged in (session in localStorage), on dashboard | Open second tab in same context; open page in new context | Second tab logged in; new context redirected to /login | As expected - all assertions passed | Pass | Pass |
| TC-SES-09 | Registered user, logged in (session in localStorage), on dashboard | Replace token with garbage; submit new task form | Redirect to login with expired message | As expected - all assertions passed | Pass | Pass |

## Network failures  (`tests/e2e/network.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-NET-01 | Registered user exists | Abort POST /api/auth/login (connection refused); submit login | Network error message; stays on /login; email kept; no token | As expected - all assertions passed | Pass | Pass |
| TC-NET-02 | Registered user, logged in (session in localStorage), on dashboard | Fill new task; go offline; Create; go online; Create | Offline: network error, input kept, no row. Online: task created once | As expected - all assertions passed | Pass | Pass |
| TC-NET-03 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Mock GET /api/tasks as HTTP 500; open /; remove mock; click Retry | Server-error banner; after Retry list shows task | As expected - all assertions passed | Pass | Pass |
| TC-NET-04 | Registered user, logged in (session in localStorage), on dashboard | Mock GET /api/tasks as 502 HTML page; reload | Server-error banner (no crash on non-JSON) | As expected - all assertions passed | Pass | Pass |
| TC-NET-05 | Registered user, logged in (session in localStorage), on dashboard | Delay GET /api/tasks by 1.5 s; reload | Loading indicator visible, then content | As expected - all assertions passed | Pass | Pass |
| TC-NET-06 | Registered user, logged in (session in localStorage), on dashboard | Delay POST by 1.5 s; double-click Create | Exactly one row created | As expected - all assertions passed | Pass | Pass |
| TC-NET-07 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Abort DELETE request; confirm delete | Network error banner; task still in list and DB | As expected - all assertions passed | Pass | Pass |
| TC-NET-08 | Registered user, logged in (session in localStorage), on dashboard; 1 task | Open edit; type new title while a duplicate GET answers 1.5 s late | Typed value is not overwritten | As expected - all assertions passed | Pass | Pass |

## Unauthorized access (API)  (`tests/api/authz.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-AUTHZ-01 | No token | Call every task endpoint and /auth/me without Authorization | All return 401 "Authentication required" | As expected - all assertions passed | Pass | Pass |
| TC-AUTHZ-02 | No valid token | Call /api/tasks with malformed Authorization headers | All 401 | As expected - all assertions passed | Pass | Pass |
| TC-AUTHZ-03 | Owner with a task; second user | Second user GET/PUT/DELETE owner task; list tasks | All 404; intruder list empty; DB row unchanged | As expected - all assertions passed | Pass | Pass |
| TC-AUTHZ-04 | Registered user exists | Login and /auth/me responses | No "password" or bcrypt hash in body | As expected - all assertions passed | Pass | Pass |
| TC-AUTHZ-05 | Two users | POST task with user_id/userId of the other user | Task belongs to caller, not victim | As expected - all assertions passed | Pass | Pass |

## Server-side validation via bypass (API)  (`tests/api/validation.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-VAL-01 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with missing title ({}) | 400 "Validation failed" with fields.title; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-02 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with whitespace-only title ("   ") | 400 "Validation failed" with fields.title; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-03 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with title of 101 characters (101 x "a") | 400 "Validation failed" with fields.title; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-04 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with title is not a string (12345) | 400 "Validation failed" with fields.title; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-05 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with description of 501 characters (501 chars) | 400 "Validation failed" with fields.description; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-06 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with priority not in list ("urgent") | 400 "Validation failed" with fields.priority; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-07 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with status not in list ("archived") | 400 "Validation failed" with fields.status; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-08 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with due date in the past (yesterday) | 400 "Validation failed" with fields.dueDate; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-09 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with due date with bad format ("31/12/2030") | 400 "Validation failed" with fields.dueDate; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-10 | Registered user with valid JWT; API called directly (no UI) | POST /api/tasks with impossible calendar date ("2030-02-30") | 400 "Validation failed" with fields.dueDate; no row | As expected - all assertions passed | Pass | Pass |
| TC-VAL-11 | Registered user with valid JWT; API called directly (no UI) | POST 100-char title, 500-char description, due today | 201; row stored with today's date | As expected - all assertions passed | Pass | Pass |
| TC-VAL-12 | Registered user with valid JWT; API called directly (no UI) | POST title "   Padded title   " | 201; stored title is "Padded title" | As expected - all assertions passed | Pass | Pass |
| TC-VAL-13 | No session | POST /api/auth/register with missing name | 400 with fields.name | As expected - all assertions passed | Pass | Pass |
| TC-VAL-14 | No session | POST /api/auth/register with invalid email | 400 with fields.email | As expected - all assertions passed | Pass | Pass |
| TC-VAL-15 | No session | POST /api/auth/register with short password "Pa1" | 400 with fields.password | As expected - all assertions passed | Pass | Pass |
| TC-VAL-16 | No session | POST /api/auth/register with password without digit | 400 with fields.password | As expected - all assertions passed | Pass | Pass |
| TC-VAL-17 | No session | POST /api/auth/register with password over 64 chars | 400 with fields.password | As expected - all assertions passed | Pass | Pass |
| TC-VAL-18 | No session | POST /api/auth/login with truncated JSON body | 400 "Malformed JSON body" | As expected - all assertions passed | Pass | Pass |
| TC-VAL-19 | No session | POST /api/auth/login without password | 400 | As expected - all assertions passed | Pass | Pass |
| TC-VAL-20 | No session | Register with Mixed.Case@Example.COM | 201; email stored lower-case | As expected - all assertions passed | Pass | Pass |

## API robustness  (`tests/api/robustness.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-ROB-01 | Registered user with valid JWT; API called directly (no UI) | GET/PUT/DELETE /api/tasks/{abc,-1,0,1.5,0x10,1e3,999999,99999999999,2147483648} | Always 404 "Task not found" (never 500) | As expected - all assertions passed | Fail | Pass |
| TC-ROB-02 | Registered user with valid JWT; API called directly (no UI) | POST task with 200 kB description | 413 "Request body too large"; no row | As expected - all assertions passed | Fail | Pass |
| TC-ROB-03 | Registered user with valid JWT; API called directly (no UI) | POST with text/plain body; POST JSON array | Both 400; no row | As expected - all assertions passed | Pass | Pass |
| TC-ROB-04 | Registered user with valid JWT; API called directly (no UI); tasks "10%", "file_v2", "Ordinary" | Search q=%, q=_, q=10% | Each returns only the literally matching task | As expected - all assertions passed | Fail | Pass |

## Database connection loss  (`tests/resilience/db-connection-loss.spec.js`)

| ID | Preconditions | Steps | Expected result | Actual result (Run 5) | Run 3 | Run 5 |
|---|---|---|---|---|---|---|
| TC-ROB-05 | Registered user with valid JWT; API called directly (no UI) | Terminate the API's idle DB connections from PostgreSQL; call /health and /tasks | API process alive; health 200 {database: up}; tasks 200 | As expected - all assertions passed | Fail | Pass |

**Total unique test cases: 89**
