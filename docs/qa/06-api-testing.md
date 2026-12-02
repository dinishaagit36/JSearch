# 06 - API Testing

**Author:** Dinisha Gnyawali - **Last updated:** 2 Dec 2026

## 1. Automated API tests (node:test)
`tests/api/*.test.js` start the real Express app on a random port against `MONGODB_URI_TEST`, seed it, and drive it with `fetch` and a cookie jar (`helpers.js`). Suites: auth, jobs/admin, applications, profile (26 tests). **The database named by `MONGODB_URI_TEST` is wiped on every run**; the helper refuses URIs that do not contain "test".

Set `MONGODB_URI_TEST` in `.env` to a separate Atlas database called `jsearch_test`, then run:
```powershell
npm.cmd run test:api
```
To save the output as evidence:
```powershell
npm.cmd run test:api 2>&1 | Tee-Object docs\qa\evidence\api-tests-output.txt
```

## 2. Postman (run in the Postman desktop app)
Files: `postman/JSearch.postman_collection.json` (19 requests in 5 folders: Public, Auth, Profile, Access control, Admin) and `postman/JSearch.postman_environment.json`.

Steps:
1. Start the app: `npm.cmd run dev` (http://localhost:5000). Check http://localhost:5000/api/health shows `{"ok":true}`.
2. In Postman, create a blank workspace (do not use "Open a local folder": it switches Postman to Local mode and offers to convert the files to YAML). Click **Import** and select both files.
3. Select the environment **JSearch local** (top right).
4. In the environment, set `adminPassword` to the real admin password. The file in the project keeps the placeholder `change-me`; never commit a real password.
5. Open the collection, click **Run**, then **Start run**. Postman keeps the login cookie between requests, so the seeker login in the Auth folder is used by the later folders, and the Admin folder logs in as admin itself.
6. Each request has assertions in its Tests tab (status code, response shape, no password hash leaked, role never admin). 19 requests contain 22 assertions in total. Save a screenshot of the run summary.

Newman (command-line Postman) is not set up in this project.

The collection leaves some test data behind (users named "Mallory"). Run `npm.cmd run seed:reset` on a demo database to clean it.

## 3. Status-code expectations
| Situation | Code |
|---|---|
| Success / created | 200 / 201 |
| Validation failure | 400 (message in `error`) |
| Not logged in | 401 (`/auth/me` is the exception: it returns 200 with `user: null`) |
| Wrong role or not the owner | 403 (or 404 to avoid revealing existence) |
| Duplicate | 409 |
| Rate limit | 429 (30 login/register attempts per 15 minutes per IP) |

## 4. Endpoint groups
`/api/auth`, `/api/profile`, `/api/files`, `/api/jobs`, `/api/companies`, `/api/applications`, `/api/payments`, `/api/admin`, `/api/config`, `/api/health`.

## 5. Results
| Date | Suite | Passed / total | Evidence |
|---|---|---|---|
| Earlier run | Automated (`test:api`), run 1 | 22 / 26 (4 test-script defects, fixed) | [api-tests-run1.txt](evidence/api-tests-run1.txt) |
| Earlier run | Automated (`test:api`), run 2 | 26 / 26 | [api-tests-run2.txt](evidence/api-tests-run2.txt) |
| 1 Dec 2026 | Automated (`test:api`), re-run | 26 / 26 | terminal output not saved |
| 2 Dec 2026 | Postman collection | 19 requests, 22 assertions, 0 failed (clean run) | [Postman-run1.png](evidence/Postman-run1.png), [Postman-run2.png](evidence/Postman-run2.png), [Postman-run3.png](evidence/Postman-run3.png) |

Postman defects: BUG-020 (wrong response field in the "Create vacancy" test, fixed) and BUG-021 ("Register as admin attempt" used a phone number that is sometimes too short; the corrected collection file uses `98{{$timestamp}}`; to be confirmed with 3 consecutive clean runs). See [04-bug-reports](04-bug-reports.md).
