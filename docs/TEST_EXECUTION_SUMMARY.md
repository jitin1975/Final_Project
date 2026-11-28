# TaskFlow - Test Execution Summary

Environment: Ubuntu 24.04, Node.js 22, PostgreSQL 16, Playwright 1.63, Chromium 153 (headless shell) and Google Chrome for Testing 153.
Workers: 4 (parallel), retries: 0. All numbers below are taken from the JSON result files in `docs/test-runs/`.

| Run | Code version | Unique cases | Executions | Passed | Failed | Pass % | Fail % |
|---|---|---|---|---|---|---|---|
| Run 1 | Original build | 77 | 129 | 95 | 34 | 73.6% | 26.4% |
| Run 2 | After fixing BUG-01..09 | 77 | 129 | 129 | 0 | 100.0% | 0.0% |
| Run 3 | Audit: new tests, before audit fixes | 89 | 148 | 132 | 16 | 89.2% | 10.8% |
| Run 5 | Final (after all fixes) | 89 | 148 | 148 | 0 | 100.0% | 0.0% |

Additional reliability runs on the final code:

- `--repeat-each=2` (api + chromium + chrome): **294 / 294 passed**
- Resilience project `--repeat-each=3`: **3 / 3 passed**
- `--workers=1` serial order (api + chromium): **88 / 88 passed** (tests do not depend on order)

## Final run by category

| Category | Cases | Executions | Passed | Pass % |
|---|---|---|---|---|
| Registration & authentication | 14 | 28 | 28 | 100.0% |
| Task CRUD & DB updates | 12 | 24 | 24 | 100.0% |
| Critical workflows | 2 | 4 | 4 | 100.0% |
| Bypass testing (UI) | 7 | 14 | 14 | 100.0% |
| Session-data testing | 9 | 18 | 18 | 100.0% |
| Network failures | 8 | 16 | 16 | 100.0% |
| UI robustness & navigation | 7 | 14 | 14 | 100.0% |
| Unauthorized access (API) | 5 | 5 | 5 | 100.0% |
| Server validation via bypass (API) | 20 | 20 | 20 | 100.0% |
| API robustness | 4 | 4 | 4 | 100.0% |
| DB connection loss | 1 | 1 | 1 | 100.0% |

## Final run by project / browser

| Project | Executions | Passed |
|---|---|---|
| api | 29 | 29 |
| resilience | 1 | 1 |
| chromium | 59 | 59 |
| chrome | 59 | 59 |

## Not executed

Firefox and WebKit projects are configured but could not be executed in our environment because the
Playwright browser download hosts were blocked by its network policy. Run `npx playwright install` and
`npm test` on a normal machine to execute them.

## Failing tests per run

### Run 1

- `api/validation.spec.js` - TC-VAL-due date in the past: rejected with 400
- `api/validation.spec.js` - TC-VAL-email is stored in lowercase
- `api/validation.spec.js` - TC-VAL-impossible calendar date: rejected with 400
- `api/validation.spec.js` - TC-VAL-title of 101 characters: rejected with 400
- `api/validation.spec.js` - TC-VAL-trim: surrounding whitespace in the title is trimmed before saving
- `api/validation.spec.js` - TC-VAL-whitespace-only title: rejected with 400
- `e2e/auth.spec.js` - TC-AUTH-08 duplicate email with different letter case is rejected
- `e2e/auth.spec.js` - TC-AUTH-11 email is case-insensitive at login
- `e2e/auth.spec.js` - TC-AUTH-12 logout clears session and protected pages are no longer reachable
- `e2e/auth.spec.js` - TC-AUTH-14 logout after being redirected away from /login works without client errors
- `e2e/bypass.spec.js` - TC-BYP-01 removing the maxlength attribute: 150-char title is rejected by the server
- `e2e/bypass.spec.js` - TC-BYP-04 whitespace-only title injected into the request is rejected
- `e2e/bypass.spec.js` - TC-BYP-05 past due date injected into the request is rejected
- `e2e/network.spec.js` - TC-NET-06 slow API + double click on "Create task" creates only one task
- `e2e/network.spec.js` - TC-NET-08 a late (stale) response does not overwrite what the user typed in the edit form
- `e2e/session.spec.js` - TC-SES-02 tampered token (signature altered) logs the user out with a message
- `e2e/session.spec.js` - TC-SES-03 expired token logs the user out with a message
- `e2e/session.spec.js` - TC-SES-04 forged token (wrong secret) claiming another user id gives no access
- `e2e/session.spec.js` - TC-SES-06 token of a user deleted from the database is rejected
- `e2e/session.spec.js` - TC-SES-09 session expiring mid-use: next action redirects to login
- `e2e/tasks.spec.js` - TC-TASK-12 tasks persist after reload and after logging out and back in

### Run 3

- `api/robustness.spec.js` - TC-ROB-01 invalid or out-of-range task IDs return 404 for GET, PUT and DELETE
- `api/robustness.spec.js` - TC-ROB-02 request body larger than 100 kB is rejected with 413, not 500
- `api/robustness.spec.js` - TC-ROB-04 search treats % and _ as normal characters, not SQL wildcards
- `api/robustness.spec.js` - TC-ROB-05 API keeps working after its database connections are dropped
- `e2e/robustness.spec.js` - TC-NET-09 API that never answers: request times out with a clear message
- `e2e/robustness.spec.js` - TC-TASK-13 marking a task done while filtering "To do" removes it from that list
- `e2e/robustness.spec.js` - TC-TASK-14 success message is not shown again after a page reload
- `e2e/robustness.spec.js` - TC-TASK-15 deleting a task that was already deleted elsewhere removes it cleanly
- `e2e/robustness.spec.js` - TC-UI-01 unknown URL shows a "Page not found" page with a working link back
- `e2e/robustness.spec.js` - TC-UI-03 edit page with an invalid or out-of-range task ID shows "Task not found"

