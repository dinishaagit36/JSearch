# Evidence index

Raw output and screenshots from my own test runs. Results are summarised in [05-test-execution-report](../05-test-execution-report.md).

| File | What it shows |
|---|---|
| `unit-tests-output.txt` | Raw output of `npm run test:unit` (103 / 103 passed) |
| `unit-test1.png` | Unit test summary: 103 tests, 103 passed |
| `unit-test2.png` | The unit test command being run |
| `unit-test3.png`, `unit-test4.png` | Detail of individual unit tests |
| `api-tests-run1.txt` | Raw output, API run 1: 22 passed, 4 failed (test-script defects) |
| `api-test-run1.png` | Summary of API run 1 |
| `api-tests-run2.txt` | Raw output, API run 2: 26 / 26 passed |
| `api-test-run2.png` | Summary of API run 2 |
| `api-test-run4.png` | Tail of the saved run 2 output (26 / 26) |
| `api-test-run3.png` | First attempt: 30 of 30 failed at setup (database connection), see BUG-016 and BUG-017. Not a test result |
| `Postman-run1.png` to `Postman-run3.png` | Postman runner summaries |
| `security_cookie.png` | Session cookie `jsearch_token`: HttpOnly, SameSite Lax |
| `security_xss.png` | XSS payload in the profile headline shown as plain text |
| `security_redirect.png` | `?next=//evil.com` ignored after login |
| `security_headers.png` | Response headers: Content-Security-Policy, X-Content-Type-Options |
