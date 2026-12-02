# JSearch - Job Portal for Nepal

A full-stack job portal inspired by Nepali job sites, built to be smaller and cleaner. Job seekers build a profile and apply with a CV; employers post vacancies; an admin moderates everything. Includes a documented QA package with automated, API and manual testing.

**Live demo:** https://YOUR-APP.onrender.com _(replace after deploying; the free server sleeps, so the first load can take up to a minute)_
**QA package:** [docs/qa](docs/qa/README.md) - **Author:** Dinisha Gnyawali

**Tech stack:** Node.js, Express 5, MongoDB (Mongoose), vanilla JavaScript front end, JWT cookie auth, `node:test`, Postman, GitHub Actions, Render + MongoDB Atlas.

## Features
- **Job seekers** - account with photo, headline, summary, skills, education, experience, links and CV; profile-strength meter; apply in one click with a snapshot of your profile; save jobs; track every application stage.
- **Employers** - company profile and logo; post/edit vacancies (skills, education, experience, salary, deadline); review applicants with full profiles and CVs; shortlist, interview, hire.
- **Admin dashboard** - add, edit, feature, approve/reject and delete any vacancy; fix recruiters' mistakes; browse all applications; manage users; payments; activity log of every admin change.
- Search with filters (category, type, level, salary, experience), sorting, pagination, comments, company pages.
- Optional fees (default Rs 0) with a mock gateway and eSewa ePay v2 (sandbox verification still pending).
- Security: bcrypt passwords, httpOnly JWT cookie, rate limiting, helmet CSP, upload magic-byte checks, server-side payment amounts.

## Demo accounts
| Role | Login | Password |
|---|---|---|
| Admin | value of `ADMIN_EMAIL` | value of `ADMIN_PASSWORD` |
| Seeker | seeker@jsearch.local | Seeker@12345 |
| Employer | employer@jsearch.local | Employer@12345 |

These passwords are for local testing and the public demo only. The demo seeker has no CV uploaded; upload a small PDF in the profile before applying.

## Run locally
Needs Node 20+ and MongoDB (local, or a free Atlas cluster).
```bash
npm install
cp .env.example .env          # Windows: copy .env.example .env  - then edit MONGODB_URI, JWT_SECRET and ADMIN_PASSWORD
npm run seed                  # demo data + admin account
npm run dev                   # http://localhost:5000
```
On Windows PowerShell, if scripts are blocked, use `npm.cmd` instead of `npm`.

## Tests
```bash
npm run test:unit   # no database needed
npm run test:api    # needs MONGODB_URI_TEST in .env (a separate database whose name contains "test"; it is wiped)
```
| Suite | Result |
|---|---|
| Unit tests (`node:test`) | 103 / 103 passed |
| API integration tests (`node:test`) | 26 / 26 passed |
| Postman collection | 19 requests, 22 assertions, 0 failed |
| Manual test cases | 15 run, 15 passed (of 82 documented cases) |
| Security checks done by hand | 4 run, 4 passed |

Full results, evidence, defects found and known gaps: [docs/qa](docs/qa/README.md). The CI workflow runs the unit and API suites on every push.

## Project layout
`app.js` / `server.js` (app factory + entry) - `routes/` - `models/` - `middleware/` - `utils/` - `scripts/seed.js` - `public/` (HTML, CSS, JS) - `tests/` - `docs/qa/` - `postman/`

## Deploy
Free on Render + MongoDB Atlas: [DEPLOY.md](DEPLOY.md).

## About this project
Built as a personal project, with AI assistance (Claude). I ran the tests and the manual and security checks myself and recorded the real results; checks that have not been run are marked as such in the QA documents.

## License
Copyright (c) 2026 Dinisha Gnyawali. All rights reserved. The source is published for viewing and evaluation only; see [LICENSE](LICENSE).

## Roadmap
Email notifications, saved searches, browser end-to-end tests, S3 storage for uploads.
