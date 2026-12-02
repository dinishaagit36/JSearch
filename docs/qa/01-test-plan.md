# 01 - Test Plan

**Author:** Dinisha Gnyawali - **Version:** 1.1 - **Last updated:** 2 Dec 2026
**Product:** JSearch v2.0.0 - **Stack:** Node 20+/Express 5, MongoDB (Mongoose), vanilla JS front end

## 1. Objectives

Show that the portal lets seekers build a profile and apply with a CV, lets employers post and manage vacancies, and lets an admin moderate everything - and that it does so securely.

## 2. Scope

**In scope:** registration/login, applicant profile (skills, education, experience, photo, CV), job search/filter, apply flow, employer dashboard, admin dashboard (CRUD, review queue, users, audit log), optional payments, file upload security, basic accessibility and responsiveness.
**Out of scope:** load/performance testing at scale, real eSewa production flow (signature logic is unit-tested only; sandbox verification is open), email delivery (not implemented).

## 3. Test levels and approach

| Level                           | Tooling                                                                       | Where                                                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Unit                            | `node:test` (no dependencies)                                                 | `tests/unit` - validators, file-type sniffing, job input cleaning, profile strength, response shaping, eSewa signature |
| API / integration (automated)   | `node:test` + `fetch` against `createApp()` and a test MongoDB                | `tests/api`                                                                                                            |
| API (Postman)                   | Postman collection (19 requests, 22 assertions), run in the Postman app against the local server | `postman/`                                                                                                           |
| Manual functional + exploratory | Test cases in [03](03-test-cases.md), run in the browser                      | `docs/qa/03-test-cases.md`                                                                                             |
| Security                        | Checklist in [07](07-security-checklist.md), checks done by hand              | `docs/qa/07-security-checklist.md`                                                                                     |
| CI                              | GitHub Actions, Node 20 & 22, MongoDB 7 service; runs the unit and API suites | `.github/workflows/ci.yml`                                                                                             |

Techniques used: equivalence partitioning and boundary values (password length 8-72, file size 5 MB, salary min/max), state-transition testing (job and application lifecycles), role-based access matrix, negative testing, error guessing for upload and search inputs.

## 4. State models under test

- Job: `pending_payment -> pending_review -> active -> closed` / `rejected -> (resubmit) pending_review`
- Application: `pending_payment -> submitted -> under_review -> shortlisted -> interview -> hired | rejected | withdrawn`

## 5. Role-access matrix (expected)

| Action                  | Anonymous | Seeker           | Employer      | Admin |
| ----------------------- | --------- | ---------------- | ------------- | ----- |
| Browse active jobs      | yes       | yes              | yes           | yes   |
| Apply                   | no        | yes              | no            | no    |
| Post vacancy            | no        | no               | yes           | yes   |
| Edit any vacancy        | no        | no               | own only      | yes   |
| See applicants          | no        | own applications | own vacancies | all   |
| Admin panel / audit log | no        | no               | no            | yes   |

## 6. Environments

Local (Windows, Node v22.23.2, MongoDB Atlas M0), CI (GitHub Actions: Node 20 and 22, MongoDB 7 service), demo (Render + Atlas, `DEMO_MODE=true`). Browsers: Microsoft Edge and Google Chrome (latest).

## 7. Entry / exit criteria

- Entry: build starts, `npm run test:unit` green.
- Exit: 100% of High-priority cases executed and passed, no open Critical/High defects, API suite green in CI.

## 8. Risks

| Risk                                                  | Mitigation                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| File upload abuse                                     | Magic-byte check, random server file names, 5 MB cap, authorised downloads only |
| Broken access control                                 | Role matrix tests + per-resource ownership checks                               |
| Payment tampering                                     | Amount decided server-side; signature verification                              |
| Ephemeral disk on free hosting                        | Documented; demo data re-seeded on start                                        |
| eSewa signature not verified against official samples | Flagged as open item; use mock gateway until sandbox-tested                     |

## 9. Deliverables

This folder, the Postman collection, the automated suites and CI workflow.
