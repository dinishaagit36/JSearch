# 05 - Test Execution Report

**Build:** JSearch 2.0.0
**Tester:** Dinisha Gnyawali
**Environment:** Windows, Node.js v22.23.2, MongoDB Atlas (M0), Postman desktop app
**Last updated:** 2 Dec 2026

## Summary

| Suite | Cases | Executed | Passed | Failed | Notes |
|---|---|---|---|---|---|
| Unit (`npm run test:unit`) | 103 | 103 | **103** | 0 | 28 suites; about 1-2 s. Re-run on 1 Dec 2026 with the same result |
| API automated (`npm run test:api`) | 26 | 26 | **26** | 0 | Run 1: 22 / 26 (4 test-script defects, see BUG-018, BUG-019). Run 2: 26 / 26. Re-run on 1 Dec 2026: 26 / 26 |
| API Postman collection (`postman/`) | 19 requests, 22 assertions | 19 | **22 assertions** | 0 | Clean run on 2 Dec 2026, Errors 0. Collection defects BUG-020 (fixed) and BUG-021 (flaky phone number, fix to be confirmed with 3 clean runs) |
| Security checks ([07](07-security-checklist.md)) | 14 | 4 | **4** | 0 | Done by hand on 2 Dec 2026: session cookie, XSS, open redirect, security headers. Secrets check (row 12) in progress. The other rows rely on automated tests or are not yet run |
| Manual ([03](03-test-cases.md)) | 82 | 15 | **15** | 0 | Run by hand on 2 Dec 2026 (includes the 4 cases that overlap with the security checks). The other cases are covered by automated tests or not yet run; results are in the Result column of 03 |

## Evidence

All evidence files are in [evidence/](evidence/).

**Unit tests:** 103 tests, 103 passed, 0 failed.
![Unit tests](evidence/unit-test1.png)
More screenshots: [unit-test2.png](evidence/unit-test2.png) (the command), [unit-test3.png](evidence/unit-test3.png), [unit-test4.png](evidence/unit-test4.png) (detail). Raw output: [unit-tests-output.txt](evidence/unit-tests-output.txt)

**API automated, run 1:** 26 tests, 22 passed, 4 failed. All four failures were mistakes in the test scripts, not defects in the application:

| Test | Why it failed | Fix |
|---|---|---|
| TC-APP: apply (fee is 0) | Test assumed the demo seeker had a CV; the app correctly answered `PROFILE_INCOMPLETE` | Test now uses a fresh applicant and attaches a CV |
| TC-APP: apply twice | Same cause (400 instead of 409) | Same fix |
| TC-AUTH: wrong password, right password, logout | Test expected 401 from `/auth/me` after logout; the app returns 200 with `user: null` by design | Assertion corrected |
| TC-ADMIN: add, edit, feature, delete | Test read `job.id`; the admin create endpoint returns `{ id }` | Assertion corrected |

![API run 1](evidence/api-test-run1.png)
Raw output: [api-tests-run1.txt](evidence/api-tests-run1.txt)

**API automated, run 2:** 26 tests, 26 passed, 0 failed.
![API run 2](evidence/api-test-run2.png)
Summary of the saved output: [api-test-run4.png](evidence/api-test-run4.png). Raw output: [api-tests-run2.txt](evidence/api-tests-run2.txt)

**First attempt (setup failure):** [api-test-run3.png](evidence/api-test-run3.png) shows 30 of 30 failed before any test could run, because the tests could not connect to the database (BUG-016, BUG-017). It is not a test result.

**Postman:** 19 requests, 22 assertions, 0 failed, Errors 0.
Run summaries: [Postman-run1.png](evidence/Postman-run1.png), [Postman-run2.png](evidence/Postman-run2.png), [Postman-run3.png](evidence/Postman-run3.png).

**Security checks (by hand):** [security_cookie.png](evidence/security_cookie.png), [security_xss.png](evidence/security_xss.png), [security_redirect.png](evidence/security_redirect.png), [security_headers.png](evidence/security_headers.png).

Note: a run before the collection was corrected stopped at "Create vacancy" (BUG-020). "Register as admin attempt" failed in two runs and passed in the clean one: its phone number was `98{{$randomInt}}00`, which is sometimes under 7 digits (BUG-021). The clean run passed by chance; the collection file now uses `98{{$timestamp}}`, to be confirmed with 3 consecutive clean runs. The terminal output of the 1 Dec 2026 re-runs of the unit and API suites was not saved to a file.

## My test runs

| Date | Tester | Env | Suite | Result | Open defects |
|---|---|---|---|---|---|
| 1 Dec 2026 | Dinisha Gnyawali | Windows, Node v22.23.2, Atlas | Unit (re-run) | 103 / 103 passed | 0 |
| 1 Dec 2026 | Dinisha Gnyawali | Windows, Node v22.23.2, Atlas | API automated (re-run) | 26 / 26 passed | 0 |
| 2 Dec 2026 | Dinisha Gnyawali | Windows, Postman desktop, local server | Postman | 19 requests, 22 assertions, 0 failed | 0 |
| 2 Dec 2026 | Dinisha Gnyawali | Windows, Chrome, local server | Security checks (rows 3, 6, 10, 11) | 4 / 4 passed | 0 |
| 2 Dec 2026 | Dinisha Gnyawali | Windows, Chrome, local server | Manual (15 cases) | 15 / 15 passed | 0 |

The first unit run and API runs 1 and 2 are documented above; their dates are the "Date modified" of the evidence files.

## Exit criteria check

| Criterion | Status |
|---|---|
| Unit suite green | Met (103 / 103) |
| API suite green | Met locally (26 / 26). Not yet evidenced in GitHub Actions |
| Postman collection green | Met (19 requests, 0 failed, 2 Dec 2026) |
| All High manual cases executed | Partly: 11 of 13 executed and passed. TC-APPLY-09 (fee above 0) and TC-PAYMENT-01 (amount tampering) are not run, because fees are 0 in this build |
| No open Critical/High | None known from the checks run so far |

## Known gaps

eSewa sandbox not exercised; no load testing; no automated user-interface (browser) tests; uploaded files not virus-scanned; most manual cases (67 of 82) are covered only by automated tests or have not been run; security rows 1, 2, 4, 5, 7, 8, 9, 13 and 14 have not been done by hand; the payment fee cases were not run.
