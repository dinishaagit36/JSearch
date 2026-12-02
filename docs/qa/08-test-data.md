# 08 - Test Data
**Author:** Dinisha Gnyawali - **Last updated:** 2 Dec 2026

## Seeded accounts (`npm run seed`)
The demo seeker has no CV file, so applying returns `PROFILE_INCOMPLETE` until a CV is uploaded (for example `cv-valid.pdf` below).

| Role | Login | Password |
|---|---|---|
| Admin | `ADMIN_EMAIL` from `.env` | `ADMIN_PASSWORD` from `.env` |
| Seeker (skills and education, **no CV uploaded**) | seeker@jsearch.local | Seeker@12345 |
| Employer | employer@jsearch.local | Employer@12345 |
| 5 more employers | hr.codezone@, hr.himalayan@, hr.kantipur@, hr.shree@, hr.rg@ `jsearch.local` | Employer@12345 |

Seed also creates 15 active jobs, 1 pending-review job, comments and 2 applications. `npm run seed:reset` wipes and re-creates everything.

## Boundary values
| Field | Valid | Invalid |
|---|---|---|
| Password | `Passw0rd` (8), 72 chars | `Pass0rd` (7), 73 chars, `password`, `12345678` |
| Phone | 7-15 digits | `12`, `abc` |
| CV size | 5 MB exactly | 5 MB + 1 byte |
| CV type | PDF, DOC, DOCX | EXE or HTML renamed to `.pdf` |
| Photo type | JPG, PNG | GIF, SVG |
| Salary | min <= max | min > max, negative |
| Vacancies | 1-10000 | 0, -1 |
| Deadline | today or later | yesterday |

## Hostile strings
`<img src=x onerror=alert(1)>`, `"><script>alert(1)</script>`, `((([`, `{"$gt":""}`, 10 000-character text, emoji and Devanagari text.

## Files used for upload tests
| File | Purpose | Expected result |
|---|---|---|
| `cv-valid.pdf` (small real PDF) | Valid CV | Accepted |
| `cv-valid.docx` | Valid CV | Accepted |
| `fake.pdf` (a text or .exe file renamed to `.pdf`) | Fake CV | Rejected (magic-byte check) |
| `big.pdf` (larger than 5 MB) | Size limit | Rejected |
| `photo.jpg`, `photo.png` | Valid photo | Accepted |
| `photo.gif` | Wrong photo type | Rejected |

## Notes
- The demo passwords above are for local testing and the public demo only. Never use them for real accounts.
- `npm run seed:reset` wipes all data, so use it only on demo or test databases.
- Applicants created during manual testing should use clearly fake names and emails (for example `test.user1@example.com`), never real people's details.