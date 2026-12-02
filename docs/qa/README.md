# JSearch - QA Documentation

**Author:** Dinisha Gnyawali - **Last updated:** 2 Dec 2026

Quality-assurance package for **JSearch**, a personal job-portal project for Nepal (job seekers, employers, admin).

**Tools used:** Node.js built-in test runner (`node:test`), Postman, Chrome DevTools, GitHub Actions, MongoDB Atlas.

| # | Document | What it shows |
|---|---|---|
| 01 | [Test plan](01-test-plan.md) | Scope, strategy, risks, environments, entry/exit criteria |
| 02 | [Requirements traceability matrix](02-requirements-traceability-matrix.md) | Requirement -> test case -> automation |
| 03 | [Test cases](03-test-cases.md) | 82 test cases (automated and manual) with expected results and a Result column |
| 04 | [Bug reports](04-bug-reports.md) | Defect template; 11 defects identified in the original prototype, 1 hardening item, 3 issues found during the rebuild, and 6 defects found in my own test runs (BUG-016 to BUG-021) |
| 05 | [Test execution report](05-test-execution-report.md) | What was actually run, with results and evidence |
| 06 | [API testing](06-api-testing.md) | Automated API suite and the Postman collection |
| 07 | [Security checklist](07-security-checklist.md) | OWASP-style checks with manual steps and results |
| 08 | [Test data](08-test-data.md) | Accounts, files and boundary values |

Screenshots and raw test output are in [evidence/](evidence/) (an index is in [evidence/README.md](evidence/README.md)).

## Current status

| Suite | Result | Date |
|---|---|---|
| Unit tests (`node:test`) | 103 / 103 passed | 1 Dec 2026 (re-run) |
| API tests (`node:test`, Atlas test database) | 26 / 26 passed (first run 22 / 26: four test-script defects, fixed) | 1 Dec 2026 (re-run) |
| Postman collection | 19 requests, 22 assertions, 0 failed | 2 Dec 2026 |
| Manual test cases | 15 executed, 15 passed (of 82; the rest are covered by automated tests or not yet run) | 2 Dec 2026 |
| Security checks | 4 done by hand, 4 passed (cookie, XSS, open redirect, headers); the others rely on automated tests or are not yet run | 2 Dec 2026 |

Details, evidence and known gaps are in [05](05-test-execution-report.md). In [03](03-test-cases.md) and [07](07-security-checklist.md), an empty Result cell means the check has not been executed by hand.

## Run the tests (Windows PowerShell)

```powershell
npm.cmd run test:unit        # 103 tests, no database needed
npm.cmd run test:api         # 26 tests; needs MONGODB_URI_TEST in .env (a separate "jsearch_test" database, which is wiped)
```
Set `MONGODB_URI_TEST` in your `.env` file, using a database name that contains "test" (the helper refuses anything else). Example, with placeholders:
```
MONGODB_URI_TEST=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/jsearch_test?retryWrites=true&w=majority
```
(On macOS/Linux use `npm run ...`.)

The Postman steps are in [06](06-api-testing.md). The CI workflow [.github/workflows/ci.yml](../../.github/workflows/ci.yml) runs the unit and API suites on every push to GitHub.

## About this work
This project was built with AI assistance (Claude). I ran the tests, performed the manual and security checks, and recorded the results myself. Items that have not been run are marked as such rather than filled in.
