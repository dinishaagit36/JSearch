# 03 - Test Cases

Legend - **Automation** shows how a case is covered: `API` / `Unit` mean an automated script exists, `Manual` means it is run by hand in the browser or Postman. The **Result** and **Date** columns are filled in only after I have executed the case by hand (Pass / Fail / Blocked). Empty means not yet run by hand; automated results are summarised in the execution report, not in these columns. Overall results are summarised in [05-test-execution-report](05-test-execution-report.md).

## Registration

| ID         | Title                                                 | Steps                                                      | Expected result                                                       | Priority | Type       | Automation        | Result | Date |
| ---------- | ----------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------- | -------- | ---------- | ----------------- | --- | --- |
| TC-AUTH-01 | Register seeker with valid data                       | Fill name, phone, email, strong password -> Create account | Account created, redirected to profile with welcome message           | High     | Functional | API: auth.test.js |  |  |
| TC-AUTH-02 | Register with weak password (<8, no digit, no letter) | Submit each variant                                        | 400 with a clear message; no account                                  | High     | Negative   | API: auth.test.js |  |  |
| TC-AUTH-03 | Register with invalid email                           | Enter `abc@`                                               | Validation error                                                      | Medium   | Negative   | API: auth.test.js |  |  |
| TC-AUTH-04 | Register with invalid phone                           | Enter `12`                                                 | Validation error (7-15 digits)                                        | Medium   | Negative   | API + unit        |  |  |
| TC-AUTH-05 | Duplicate email/phone                                 | Register twice                                             | 409 'already exists'                                                  | High     | Negative   | API: auth.test.js |  |  |
| TC-AUTH-06 | Self-register as admin                                | POST role=admin                                            | Account is created as seeker, never admin                             | High     | Security   | API: auth.test.js |  |  |
| TC-AUTH-07 | Employer without company name                         | Role employer, empty company                               | 400                                                                   | Medium   | Negative   | API: auth.test.js |  |  |
| TC-AUTH-08 | Password confirmation mismatch                        | Different confirm value                                    | Error toast, no request sent                                          | Low      | Negative   | Manual            |  |  |
| TC-AUTH-09 | Login with email                                      | Valid credentials                                          | Redirect by role (seeker/employer -> dashboard, admin -> admin panel) | High     | Functional | API: auth.test.js |  |  |
| TC-AUTH-10 | Login with phone number                               | Phone instead of email                                     | Login succeeds                                                        | Medium   | Functional | Manual            |  |  |
| TC-AUTH-11 | Login wrong password                                  | Wrong password                                             | 401 generic message (no hint which field is wrong)                    | High     | Negative   | API: auth.test.js |  |  |
| TC-AUTH-12 | Logout                                                | Click Logout                                               | Cookie cleared, /me returns 200 with `user: null`                                       | High     | Functional | API: auth.test.js |  |  |
| TC-AUTH-13 | Brute-force limit                                     | Send >N login attempts fast                                | 429 from rate limiter                                                 | High     | Security   | Manual            | Pass | 2 Dec 2026 |
| TC-AUTH-14 | Session cookie flags                                  | Inspect cookie                                             | httpOnly, sameSite=lax, secure in production                          | High     | Security   | Manual            | Pass | 2 Dec 2026 |
| TC-AUTH-15 | Deactivated user cannot login                         | Admin deactivates, user logs in                            | Rejected                                                              | High     | Functional | Manual            | Pass | 2 Dec 2026 |
| TC-AUTH-16 | Protected pages redirect                              | Open /dashboard.html logged out                            | Redirect to login with ?next=                                         | Medium   | Functional | Manual            | Pass | 2 Dec 2026 |
| TC-AUTH-17 | Open redirect via ?next=                              | `?next=//evil.com`                                         | Ignored; user goes to default page                                    | High     | Security   | Manual            | Pass | 2 Dec 2026 |

## Applicant profile

| ID            | Title                                | Steps                             | Expected result                         | Priority | Type       | Automation                | Result | Date |
| ------------- | ------------------------------------ | --------------------------------- | --------------------------------------- | -------- | ---------- | ------------------------- | --- | --- |
| TC-PROFILE-01 | Edit profile details                 | Headline, summary, address, DOB   | Saved and shown after reload            | High     | Functional | API: profile.test.js      |  |  |
| TC-PROFILE-02 | Add skills as chips                  | Type skill + Enter; remove with x | Skills saved; duplicates ignored        | High     | Functional | API + unit                |  |  |
| TC-PROFILE-03 | Add education entries                | Add/remove rows                   | Saved in order, validated               | High     | Functional | API + unit                |  |  |
| TC-PROFILE-04 | Add experience entries               | Add/remove rows                   | Saved                                   | Medium   | Functional | API + unit                |  |  |
| TC-PROFILE-05 | Profile strength meter               | Fill more fields                  | Percentage rises, missing list shrinks  | Medium   | Functional | API + unit                |  |  |
| TC-PROFILE-06 | Upload profile photo (jpg/png)       | Choose photo                      | Avatar updates everywhere               | High     | Functional | Manual                    | Pass | 2 Dec 2026 |
| TC-PROFILE-07 | Upload CV (pdf/doc/docx)             | Choose file <=5MB                 | Saved; filename shown                   | High     | Functional | API: profile.test.js      |  |  |
| TC-PROFILE-08 | Upload fake CV (.exe renamed .pdf)   | Upload                            | Rejected by magic-byte check            | High     | Security   | API + unit                |  |  |
| TC-PROFILE-09 | Upload file >5 MB                    | Upload 6 MB file                  | Rejected, clear message                 | Medium   | Negative   | Manual                    |  |  |
| TC-PROFILE-10 | Remove photo / CV                    | Click Remove                      | File deleted from disk and flag cleared | Medium   | Functional | Manual                    |  |  |
| TC-PROFILE-11 | Another user opens my CV URL         | Direct GET /api/files/resume/:id  | 401/403                                 | High     | Security   | API: applications.test.js |  |  |
| TC-PROFILE-12 | XSS in headline                      | `<img src=x onerror=alert(1)>`    | Rendered as text, no alert              | High     | Security   | Manual                    | Pass | 2 Dec 2026 |
| TC-PROFILE-13 | Change password                      | Current + new                     | Success; old password stops working     | Medium   | Functional | Manual                    |  |  |
| TC-PROFILE-14 | Password change blocked in DEMO_MODE | Demo account                      | Rejected                                | Low      | Functional | Manual                    |  |  |

## Browsing and searching

| ID         | Title                                     | Steps                | Expected result                                                   | Priority | Type       | Automation        | Result | Date |
| ---------- | ----------------------------------------- | -------------------- | ----------------------------------------------------------------- | -------- | ---------- | ----------------- | --- | --- |
| TC-JOBS-01 | Home page statistics                      | Open /               | Counts match database                                             | Low      | Functional | Manual            |  |  |
| TC-JOBS-02 | Search by keyword                         | Type 'react'         | Matches title, skills or company                                  | High     | Functional | API: jobs.test.js |  |  |
| TC-JOBS-03 | Regex characters in search                | Search `(((`         | No crash, 200                                                     | High     | Security   | API: jobs.test.js |  |  |
| TC-JOBS-04 | Filter by category / type / level         | Select filters       | Only matching jobs                                                | High     | Functional | API: jobs.test.js |  |  |
| TC-JOBS-05 | Filter by min salary and experience       | Set values           | Only matching jobs                                                | Medium   | Functional | Manual            |  |  |
| TC-JOBS-06 | Sort newest / salary / popular            | Change sort          | Order changes accordingly                                         | Medium   | Functional | Manual            |  |  |
| TC-JOBS-07 | Pagination                                | Go to page 2         | Different results, URL updates                                    | Medium   | Functional | Manual            |  |  |
| TC-JOBS-08 | Filters persist in URL                    | Reload               | Same filters applied                                              | Low      | Usability  | Manual            |  |  |
| TC-JOBS-09 | Job detail page                           | Open a job           | Skills, education, salary, deadline, company shown; view count +1 | High     | Functional | Manual            | Pass | 2 Dec 2026 |
| TC-JOBS-10 | Expired job shows 'Expired'               | Deadline in the past | Apply disabled                                                    | High     | Functional | Manual            | Pass | 2 Dec 2026 |
| TC-JOBS-11 | Save / unsave job                         | Click heart          | Appears in Saved tab                                              | Medium   | Functional | Manual            |  |  |
| TC-JOBS-12 | Pending / rejected job hidden from public | GET /jobs/:id        | 404                                                               | High     | Security   | API: jobs.test.js |  |  |
| TC-JOBS-13 | Comments: post and delete own             | Seeker comments      | Shown; only author/admin can delete                               | Medium   | Functional | Manual            |  |  |
| TC-JOBS-14 | Company page                              | Open company         | Profile + its active jobs                                         | Low      | Functional | Manual            |  |  |

## Applying

| ID          | Title                             | Steps                       | Expected result                                     | Priority | Type       | Automation                | Result | Date |
| ----------- | --------------------------------- | --------------------------- | --------------------------------------------------- | -------- | ---------- | ------------------------- | --- | --- |
| TC-APPLY-01 | Apply with complete profile       | Click Apply -> submit       | Application created, appears in dashboard           | High     | Functional | API: applications.test.js |  |  |
| TC-APPLY-02 | Apply with incomplete profile     | No skills/CV                | PROFILE_INCOMPLETE shown with link                  | High     | Negative   | API: applications.test.js |  |  |
| TC-APPLY-03 | Attach a different CV for one job | Upload in apply form        | That CV stored with the application                 | Medium   | Functional | Manual                    |  |  |
| TC-APPLY-04 | Duplicate application             | Apply twice                 | 409                                                 | High     | Negative   | API: applications.test.js |  |  |
| TC-APPLY-05 | Employer cannot apply             | Login as employer           | 403                                                 | Medium   | Security   | API: applications.test.js |  |  |
| TC-APPLY-06 | Anonymous cannot apply            | No session                  | 401 / redirect to login                             | Medium   | Security   | API: applications.test.js |  |  |
| TC-APPLY-07 | Withdraw application              | Withdraw in dashboard       | Status = withdrawn                                  | Medium   | Functional | Manual                    |  |  |
| TC-APPLY-08 | Application snapshot immutable    | Edit profile after applying | Employer still sees the data as submitted           | Medium   | Functional | Manual                    |  |  |
| TC-APPLY-09 | Fee > 0 triggers payment          | Set APPLICATION_FEE=100     | Goes to payment, only visible to employer once paid | High     | Functional | Manual                    |  |  |

## Employer dashboard

| ID             | Title                                 | Steps                             | Expected result                                 | Priority | Type       | Automation                | Result | Date |
| -------------- | ------------------------------------- | --------------------------------- | ----------------------------------------------- | -------- | ---------- | ------------------------- | --- | --- |
| TC-EMPLOYER-01 | Post a vacancy                        | Fill form                         | pending_review, visible only after approval     | High     | Functional | API: jobs.test.js         |  |  |
| TC-EMPLOYER-02 | Vacancy validation                    | Empty title, negative salary      | 400                                             | High     | Negative   | API + unit                |  |  |
| TC-EMPLOYER-03 | Edit own vacancy                      | Change title                      | Saved                                           | High     | Functional | Manual                    | Pass | 2 Dec 2026 |
| TC-EMPLOYER-04 | Edit another employer's vacancy       | PUT other id                      | 403/404                                         | High     | Security   | API: jobs.test.js         |  |  |
| TC-EMPLOYER-05 | View applicants with full profile     | Open applicants                   | Skills, education, experience, CV download      | High     | Functional | Manual                    | Pass | 2 Dec 2026 |
| TC-EMPLOYER-06 | Change applicant status + note        | shortlisted -> interview -> hired | History recorded; hired reduces vacancies       | High     | Functional | API: applications.test.js |  |  |
| TC-EMPLOYER-07 | Close / delete vacancy                | Click Close/Delete                | Hidden from public; delete removes applications | Medium   | Functional | Manual                    |  |  |
| TC-EMPLOYER-08 | Rejected vacancy shows admin's reason | Admin rejects with note           | Employer sees note and can resubmit             | Medium   | Functional | Manual                    |  |  |

## Admin dashboard

| ID          | Title                            | Steps                     | Expected result                                                | Priority | Type       | Automation        | Result | Date |
| ----------- | -------------------------------- | ------------------------- | -------------------------------------------------------------- | -------- | ---------- | ----------------- | --- | --- |
| TC-ADMIN-01 | Non-admin blocked                | Employer GET /admin/stats | 403                                                            | High     | Security   | API: jobs.test.js |  |  |
| TC-ADMIN-02 | Overview statistics              | Open Overview             | Counts and category bars shown                                 | Medium   | Functional | Manual            |  |  |
| TC-ADMIN-03 | Add vacancy as admin             | + Add vacancy             | Created, optionally on behalf of an employer                   | High     | Functional | API: jobs.test.js |  |  |
| TC-ADMIN-04 | Edit recruiter's mistake         | Edit title/salary         | Saved and logged with before/after values                      | High     | Functional | API: jobs.test.js |  |  |
| TC-ADMIN-05 | Approve / reject pending vacancy | Review queue              | Status changes; reject note stored                             | High     | Functional | API: jobs.test.js |  |  |
| TC-ADMIN-06 | Feature / unfeature              | Click Feature             | Appears on homepage                                            | Low      | Functional | API: jobs.test.js |  |  |
| TC-ADMIN-07 | Delete vacancy                   | Delete + confirm          | Job, comments, applications removed                            | High     | Functional | API: jobs.test.js |  |  |
| TC-ADMIN-08 | Browse all applications          | Applications tab          | Filter by status works                                         | Medium   | Functional | Manual            |  |  |
| TC-ADMIN-09 | Edit user details                | Users -> Edit             | Saved                                                          | Medium   | Functional | Manual            |  |  |
| TC-ADMIN-10 | Deactivate / activate user       | Toggle                    | User cannot login while inactive; admin cannot deactivate self | High     | Functional | Manual            | Pass (UI hides the Deactivate button on the admin's own row; the server also rejects it (400), not exercised directly) | 2 Dec 2026 |
| TC-ADMIN-11 | Activity log                     | Do any edit               | Entry appears with actor and diff                              | Medium   | Functional | API: jobs.test.js |  |  |

## Payments (optional fees)

| ID            | Title                           | Steps                    | Expected result                                     | Priority | Type       | Automation          | Result | Date |
| ------------- | ------------------------------- | ------------------------ | --------------------------------------------------- | -------- | ---------- | ------------------- | --- | --- |
| TC-PAYMENT-01 | Amount is decided by the server | Tamper amount in request | Ignored                                             | High     | Security   | Manual              |  |  |
| TC-PAYMENT-02 | Mock payment success/cancel     | Pay / Cancel             | Result page matches; application/job status updated | Medium   | Functional | Manual              |  |  |
| TC-PAYMENT-03 | eSewa signature verification    | Tampered callback        | Rejected                                            | High     | Security   | Unit: esewa.test.js |  |  |

## UI, accessibility and compatibility

| ID       | Title                             | Steps                                      | Expected result                     | Priority | Type          | Automation | Result | Date |
| -------- | --------------------------------- | ------------------------------------------ | ----------------------------------- | -------- | ------------- | ---------- | --- | --- |
| TC-UI-01 | Responsive layout 375/768/1280 px | Resize                                     | No horizontal scroll, menus usable  | Medium   | Compatibility | Manual     | Pass | 2 Dec 2026 |
| TC-UI-02 | Keyboard navigation               | Tab through forms/modals                   | Visible focus, Esc closes modal     | Medium   | Accessibility | Manual     |  |  |
| TC-UI-03 | Reduced motion                    | OS setting on                              | Animations disabled                 | Low      | Accessibility | Manual     |  |  |
| TC-UI-04 | Browsers: Edge and Chrome         | Smoke test of home, jobs, login, dashboard | No layout/JS errors                 | Medium   | Compatibility | Manual     |  |  |
| TC-UI-05 | 404 page                          | Open /nope                                 | Branded 404 page                    | Low      | Functional    | Manual     | Pass | 2 Dec 2026 |
| TC-UI-06 | Security headers                  | Inspect response                           | CSP, X-Content-Type-Options present | Medium   | Security      | Manual     | Pass | 2 Dec 2026 |

**Total: 82 test cases.** Executed by hand so far: 15 (all Pass, 2 Dec 2026). The rest are covered by automated tests or not yet run.
