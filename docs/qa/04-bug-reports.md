# 04 - Bug Reports

## Template

```
ID:            BUG-###
Title:         short, specific
Severity:      Critical | High | Medium | Low
Priority:      P1-P4
Reported by:   name, date
Environment:   OS, browser, build / commit
Steps:         1. ... 2. ...
Expected:      ...
Actual:        ...
Evidence:      screenshot / log / request
Status:        Open | Fixed | Verified
```

## A. Defects identified in the original prototype (v1) by code review

These were identified by a code review of the original prototype files during the v2 rebuild (AI-assisted review) and fixed in v2. The "Verified" column says how each fix is checked. Cells name the run that supports a fix. `Manual test pending` means I have not executed that check by hand yet.

| ID      | Sev      | Title                                                   | Actual behaviour in v1                           | v2 fix                                                                              | Verified                            |
| ------- | -------- | ------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------- | ----------------------------------- |
| BUG-001 | Critical | Hard-coded admin/business credentials in front-end code | Anyone reading the JS could log in               | Server-side auth, bcrypt hashes, roles in DB                                        | API run 2 (26/26); Postman Auth folder |
| BUG-002 | Critical | Real database credentials committed in `.env`           | MongoDB Atlas password in the repo               | `.env` git-ignored, placeholders in `.env.example`; leaked password must be rotated | Review                              |
| BUG-003 | Critical | Payment amount trusted from the browser                 | Client could send any amount                     | Amount computed server-side from config                                             | Code review; manual test pending    |
| BUG-004 | High     | Stored XSS through `innerHTML`                          | Job fields rendered unescaped                    | `App.esc` everywhere + CSP                                                          | Manual test pending (TC-PROFILE-12) |
| BUG-005 | High     | Data stored in memory only                              | Restart lost all jobs and users                  | MongoDB via Mongoose                                                                | API run 2 (tests run against MongoDB Atlas) |
| BUG-006 | High     | "Post job" form only faked a submit                     | No request was made                              | Real `POST /api/jobs` + review queue                                                | API run 2 (employer posts, status pending_review) |
| BUG-007 | High     | Fake login redirect                                     | Wrong password still navigated                   | Real session cookie, 401 on failure                                                 | API run 2; Postman "Login wrong password" (401) |
| BUG-008 | Medium   | Applications carried no resume or skills                | Employers got only a name                        | Profile snapshot + CV + skills/education                                            | API run 2 (apply with CV, employer sees it); snapshot content: TC-EMPLOYER-05 not yet run by hand |
| BUG-009 | Medium   | eSewa test secret missing the trailing `(`              | Signature could never match                      | Corrected; still **unverified against the eSewa sandbox**                           | Unit (signature round-trip only)    |
| BUG-010 | Low      | Duplicate nav link                                      | "Jobs" appeared twice                            | Single nav rendered from `app.js`                                                   | Manual test pending                 |
| BUG-011 | Low      | Two conflicting `package.json` files                    | Wrong dependencies installed depending on folder | One `package.json` at the root                                                      | Review                              |

## B. Preventive hardening (risk addressed in v2, not confirmed as a v1 defect)

| ID      | Sev    | Risk                                                                               | v2 control           | Verified                    |
| ------- | ------ | ---------------------------------------------------------------------------------- | -------------------- | --------------------------- |
| BUG-012 | Medium | Search text used in a regular expression could crash the query (for example `(((`) | `escapeRegex` helper | Unit test; API run 2; Postman "Search with regex chars" |

## C. Issues found while building v2

| ID      | Sev    | Title                                                            | Resolution                                                   |
| ------- | ------ | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| BUG-013 | Medium | Express 5 rejects the `/:slot(photo\|resume\|logo)` route syntax | Manual validation in the handler (found at design review)    |
| BUG-014 | Low    | Brand wordmark rendered as "J Search" with a gap                 | Wrapped text in one `<span>` (found in a browser screenshot) |
| BUG-015 | Low    | Static pages used the wrong skeleton class `skeleton`            | Renamed to `skel` (found by a CSS-class check)               |

## D. Defects found in my own test runs

| ID | Sev | Title | Actual behaviour | Fix | Verified |
|---|---|---|---|---|---|
| BUG-016 | Medium | API tests used the local MongoDB instead of the Atlas test database | 30 of 30 tests failed with `connect ECONNREFUSED 127.0.0.1:27017`; no test ran | `MONGODB_URI_TEST` set to the Atlas `jsearch_test` database in `.env` | Run 1: tests connected and ran |
| BUG-017 | Medium | Test helper did not use public DNS, so `mongodb+srv` lookups failed on this network | 30 of 30 tests failed with `querySrv ECONNREFUSED`; no test ran | `dns.setServers(['8.8.8.8','1.1.1.1'])` added at the top of `tests/api/helpers.js` | Run 1: tests connected and ran |
| BUG-018 | Low | Apply tests assumed the demo seeker already has a CV | `TC-APP` "can apply" got 400 `PROFILE_INCOMPLETE`; "apply twice" got 400 instead of 409. The app is correct: a CV is required | Tests now apply with a CV attached, using a fresh test applicant | Verified: API run 2, 26 / 26 |
| BUG-019 | Low | Tests assumed wrong response shapes | Logout test expected 401 from `/auth/me` but it returns 200 with `user: null` by design; admin job test expected `{ job }` but create returns `{ id }` and edit returns `{ ok, changed }` | Tests updated to the real API responses | Verified: API run 2, 26 / 26 |
| BUG-020 | Low | Postman "Create vacancy" test read the wrong response field | The test script read `json().job.id`; the admin create endpoint returns `{ id }`. The script threw a TypeError, the run stopped, and "Edit vacancy" and "Delete vacancy" never ran | Script changed to `json().id` | Verified: Postman run, 2 Dec 2026, Errors 0 |
| BUG-021 | Low | Postman "Register as admin attempt" used a phone number that was sometimes too short | Phone was `98{{$randomInt}}00`; the random part can have 1 to 4 digits, so the number was sometimes under 7 digits and the API correctly returned 400. The assertion then failed. (The same request also failed once more after the first fix; that run was not investigated further and the next run passed.) | Phone changed to `98{{$timestamp}}` (12 digits, unique per run) in the collection file | Open until 3 consecutive clean Postman runs with the corrected collection |
