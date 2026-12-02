# 07 - Security Checklist

**Author:** Dinisha Gnyawali - **Last updated:** 2 Dec 2026

**Implementation** = what the code does. **Automated test** = a script exists (results are in the execution report). **Manual check** = steps I perform myself. **Result** and **Date** are filled in only after I have done the check (Pass / Fail); empty means not yet done.

| #   | Check (OWASP area)        | Implementation                                                                                                    | Automated test (exists)       | Manual check                                                                                                           | Result | Date |
| --- | ------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------ | ---- |
| 1   | Broken access control     | `requireRole`, ownership checks on jobs, applications and files                                                   | API: auth, jobs, applications; Postman: Access control folder (403) | Log in as employer, open `/admin.html`: no data shown / redirected                                                     |        |      |
| 2   | Passwords                 | bcrypt (cost 10), length 8-72 + letter + number                                                                   | unit: validators; API: auth   | Register with `abc123` (too short): rejected                                                                           |        |      |
| 3   | Session                   | JWT in httpOnly, sameSite=lax cookie, `secure` in production                                                      | -                             | F12 → Application → Cookies → `jsearch_token`: HttpOnly ticked, SameSite = Lax                                         | Pass | 2 Dec 2026 |
| 4   | Brute force               | `express-rate-limit` on `/api/auth` (30 attempts / 15 min / IP)                                                   | -                             | Submit a wrong password more than 30 times: the app answers "too many requests" (429)                                  |        |      |
| 5   | Injection (NoSQL / regex) | Inputs coerced with `str()`/`isValidId`; search text passed through `escapeRegex`                                 | unit: helpers; API: jobs; Postman: regex search | Search for `(((` on the jobs page: no error                                                                            |        |      |
| 6   | XSS                       | All dynamic HTML passes through `App.esc`; CSP via helmet; no inline handlers                                     | -                             | Save profile headline `<img src=x onerror=alert(1)>`: shown as plain text, no pop-up                                   | Pass | 2 Dec 2026 |
| 7   | File upload               | Magic-byte detection, extension match, random names, 5 MB limit, files outside web root, authorised download      | unit: filetype; API: profile  | Rename a `.txt` file to `cv.pdf` and upload: rejected                                                                  |        |      |
| 8   | Sensitive data exposure   | `toJSON` strips hash and file internals; CV/photo only via authorised endpoints; no citizenship numbers collected | unit: shape; API              | While logged out, open `/api/files/resume/<any id>`: 401, no file                                                      |        |      |
| 9   | Payment tampering         | Amount computed server-side; signature check                                                                      | unit: esewa                   | Review: request body for payment contains no amount field                                                              |        |      |
| 10  | Open redirect             | `?next=` accepted only if it starts with a single `/`                                                             | -                             | Open `/login.html?next=//evil.com`, log in: lands on dashboard, not evil.com                                           | Pass | 2 Dec 2026 |
| 11  | Security headers          | helmet defaults + CSP                                                                                             | -                             | F12 → Network → click the page request → Response Headers: `Content-Security-Policy`, `X-Content-Type-Options` present | Pass | 2 Dec 2026 |
| 12  | Secrets                   | `.env` is git-ignored; `.env.example` has placeholders only                                                       | -                             | `git status` before pushing: `.env` is not listed                                                                      |        |      |
| 13  | Audit trail               | Admin edits recorded with diffs                                                                                   | API: jobs                     | Edit a job as admin, open Activity log: entry with before/after values                                                 |        |      |
| 14  | Dependency hygiene        | Dependencies pinned in `package.json`                                                                             | -                             | Run `npm.cmd audit` and record the number of vulnerabilities found                                                     |        |      |

Known limitation: uploaded files are not virus-scanned. `npm audit` is not part of the CI workflow.

## Evidence (checks done by hand, 2 Dec 2026)
| Row | Check | Screenshot |
|---|---|---|
| 3 | Session cookie | [security_cookie.png](evidence/security_cookie.png) |
| 6 | XSS | [security_xss.png](evidence/security_xss.png) |
| 10 | Open redirect | [security_redirect.png](evidence/security_redirect.png) |
| 11 | Security headers | [security_headers.png](evidence/security_headers.png) |
