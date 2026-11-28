# TaskFlow - Bug Reports

All defects were found by the automated suite (or the audit) and verified fixed by the final run.
Evidence (failure messages, expected vs received values) is in `docs/test-runs/` for the run named.

## BUG-01 - API accepts a whitespace-only task title

| Field | Value |
|---|---|
| Severity | High |
| Detected by | TC-BYP-04, TC-VAL-02, TC-VAL-12 |
| First failing run | Run 1 |
| Expected | 400 "Title is required"; nothing stored |
| Actual (before fix) | 201; blank-titled task stored; surrounding spaces stored untrimmed |
| Root cause | Server checked title.length === 0 only; trimming happened only in the React form |
| Fix | Server validates and stores title.trim() |
| Status | Fixed; verified in Run 5 |

## BUG-02 - Title over 100 characters causes HTTP 500

| Field | Value |
|---|---|
| Severity | High |
| Detected by | TC-BYP-01, TC-VAL-03 |
| First failing run | Run 1 |
| Expected | 400 "Title must be at most 100 characters" |
| Actual (before fix) | PostgreSQL "value too long" error, HTTP 500, generic UI banner |
| Root cause | Limit existed only as HTML maxlength and DB column size |
| Fix | Server enforces 1-100 characters |
| Status | Fixed; verified in Run 5 |

## BUG-03 - Past due dates accepted by the API

| Field | Value |
|---|---|
| Severity | Medium |
| Detected by | TC-BYP-05, TC-VAL-08 |
| First failing run | Run 1 |
| Expected | 400 "Due date cannot be in the past" |
| Actual (before fix) | 201; task created already overdue |
| Root cause | Rule existed only in the client validator |
| Fix | Server checks date >= today (unchanged past dates allowed on edit) |
| Status | Fixed; verified in Run 5 |

## BUG-04 - Impossible date 2030-02-30 causes HTTP 500

| Field | Value |
|---|---|
| Severity | Medium |
| Detected by | TC-VAL-10 |
| First failing run | Run 1 |
| Expected | 400 "Due date must be a valid date" |
| Actual (before fix) | HTTP 500 - Date.parse accepted it, PostgreSQL rejected it |
| Root cause | Date.parse rolls invalid days over |
| Fix | Strict calendar check isRealDate() |
| Status | Fixed; verified in Run 5 |

## BUG-05 - Email addresses case-sensitive (duplicate accounts, failed login)

| Field | Value |
|---|---|
| Severity | High |
| Detected by | TC-AUTH-08, TC-AUTH-11, TC-VAL-20 |
| First failing run | Run 1 |
| Expected | Duplicate rejected; login case-insensitive |
| Actual (before fix) | Two accounts for one mailbox; upper-case login failed |
| Root cause | Emails stored/compared as typed |
| Fix | Lower-case on register and login |
| Status | Fixed; verified in Run 5 |

## BUG-06 - Invalid/expired/forged session not handled

| Field | Value |
|---|---|
| Severity | High |
| Detected by | TC-SES-02,03,04,06,09 |
| First failing run | Run 1 |
| Expected | Session cleared, redirect to /login with message |
| Actual (before fix) | Dashboard stuck with error banner; bad token kept |
| Root cause | Client treated 401 like any other error |
| Fix | api.js clears session and redirects on 401 |
| Status | Fixed; verified in Run 5 |

## BUG-07 - Double-click on Create task creates duplicates

| Field | Value |
|---|---|
| Severity | Medium |
| Detected by | TC-NET-06 |
| First failing run | Run 1 |
| Expected | One task; button disabled while saving |
| Actual (before fix) | Two identical rows |
| Root cause | Button enabled during request |
| Fix | In-flight guard + disabled "Saving..." button |
| Status | Fixed; verified in Run 5 |

## BUG-08 - Late response overwrites user input in Edit form

| Field | Value |
|---|---|
| Severity | Medium |
| Detected by | TC-NET-08 (first seen in TC-WF-01) |
| First failing run | Run 1 |
| Expected | Typed text kept |
| Actual (before fix) | Form reset to server values; old title saved |
| Root cause | Effect not cancelled on stale responses |
| Fix | Ignore responses after effect cleanup |
| Status | Fixed; verified in Run 5 |

## BUG-09 - Infinite redirect loop after logout

| Field | Value |
|---|---|
| Severity | Medium |
| Detected by | TC-AUTH-14 (+ console-error guard) |
| First failing run | Run 1 |
| Expected | Login page once, no errors |
| Actual (before fix) | "Maximum update depth exceeded"; 3 Chrome tests timed out |
| Root cause | Route element chosen with stale login state |
| Fix | GuestRoute reads token at render time |
| Status | Fixed; verified in Run 5 |

## BUG-10 - API process crashes when PostgreSQL drops a connection

| Field | Value |
|---|---|
| Severity | High |
| Detected by | TC-ROB-05; manual DB restart |
| First failing run | Audit (Run 3) |
| Expected | API stays up and reconnects; 503 while DB is down |
| Actual (before fix) | Unhandled pg "error" event killed the Node process; app down until restarted |
| Root cause | No error listener on the pg Pool |
| Fix | pool.on("error"), retry of lost-connection queries, 503 for DB-down, health reports DB state |
| Status | Fixed; verified in Run 5 |

## BUG-11 - Database error during authentication logs the user out

| Field | Value |
|---|---|
| Severity | High |
| Detected by | Stability run (TC-ROB-01 got 401 while TC-ROB-05 ran) |
| First failing run | Audit (Run 4) |
| Expected | Server error (5xx); session kept |
| Actual (before fix) | HTTP 401 - client would clear the session |
| Root cause | requireAuth catch block treated every error as an invalid token |
| Fix | Only JWT errors give 401; DB errors go to the error handler |
| Status | Fixed; verified in Run 5 |

## BUG-12 - Out-of-range task IDs cause HTTP 500; hex IDs accepted

| Field | Value |
|---|---|
| Severity | Medium |
| Detected by | TC-ROB-01, TC-UI-03 |
| First failing run | Audit (Run 3) |
| Expected | 404 "Task not found" |
| Actual (before fix) | /api/tasks/99999999999 -> 500 (integer overflow); "0x10" parsed as 16 |
| Root cause | Number() used to parse IDs |
| Fix | Strict positive-integer parser with INT range check |
| Status | Fixed; verified in Run 5 |

## BUG-13 - Hung API leaves the UI loading forever

| Field | Value |
|---|---|
| Severity | Medium |
| Detected by | TC-NET-09 |
| First failing run | Audit (Run 3) |
| Expected | Request aborted with a timeout message |
| Actual (before fix) | Spinner forever; no feedback |
| Root cause | fetch had no timeout |
| Fix | 15 s AbortController timeout with clear message |
| Status | Fixed; verified in Run 5 |

## BUG-14 - Request body over 100 kB returns 500

| Field | Value |
|---|---|
| Severity | Low |
| Detected by | TC-ROB-02 |
| First failing run | Audit (Run 3) |
| Expected | 413 "Request body too large" |
| Actual (before fix) | 500 "Internal server error" |
| Root cause | Error handler ignored body-parser status |
| Fix | 413 mapping in error handler |
| Status | Fixed; verified in Run 5 |

## BUG-15 - Search treats % and _ as wildcards

| Field | Value |
|---|---|
| Severity | Low |
| Detected by | TC-ROB-04 |
| First failing run | Audit (Run 3) |
| Expected | Literal match |
| Actual (before fix) | "%" returned every task |
| Root cause | LIKE pattern not escaped |
| Fix | Escape wildcards, ILIKE ... ESCAPE |
| Status | Fixed; verified in Run 5 |

## BUG-16 - Task marked done stays in the "To do" filtered list

| Field | Value |
|---|---|
| Severity | Low |
| Detected by | TC-TASK-13 |
| First failing run | Audit (Run 3) |
| Expected | Task leaves the filtered list |
| Actual (before fix) | Done task still listed under "To do" |
| Root cause | List not re-filtered after update |
| Fix | Re-apply status filter after toggle |
| Status | Fixed; verified in Run 5 |

## BUG-17 - Success message repeats after page reload

| Field | Value |
|---|---|
| Severity | Low |
| Detected by | TC-TASK-14 |
| First failing run | Audit (Run 3) |
| Expected | Message shown once |
| Actual (before fix) | "Task created" shown again on reload |
| Root cause | Flash kept in browser history state |
| Fix | History state cleared after display |
| Status | Fixed; verified in Run 5 |

## BUG-18 - Deleting an already-deleted task shows an error and leaves a stale card

| Field | Value |
|---|---|
| Severity | Low |
| Detected by | TC-TASK-15 |
| First failing run | Audit (Run 3) |
| Expected | Card removed with info message |
| Actual (before fix) | Error banner, card remains |
| Root cause | 404 handled as generic error |
| Fix | 404 removes card, shows "Task was already deleted" |
| Status | Fixed; verified in Run 5 |

## BUG-19 - 404 page is a dead end

| Field | Value |
|---|---|
| Severity | Low |
| Detected by | TC-UI-01 |
| First failing run | Audit (Run 3) |
| Expected | Link back into the app |
| Actual (before fix) | No navigation on the page |
| Root cause | Missing link |
| Fix | "Go to my tasks" link added |
| Status | Fixed; verified in Run 5 |

## Other issues fixed during the audit

| Area | Issue | Resolution |
|---|---|---|
| Security | JWT signing secret silently fell back to a hard-coded value | Server now refuses to start in production without JWT_SECRET and warns in development |
| Config | `npm test` required Google Chrome to be installed | `npm test` uses Playwright-bundled Chromium/Firefox/WebKit; Chrome is optional (`npm run test:chrome`) |
| Test design | Connection-loss test disturbed tests running in parallel | Moved to its own `resilience` project, run alone after the main suite |
| Repository | Unused Vite template asset `client/public/icons.svg`; Vite logo as favicon | Removed; own favicon added |
