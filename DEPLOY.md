# Put JSearch online (free) and add it to your portfolio

This is the 15-minute path to host the live demo for free (cost: Rs 0).

## 1. Free database - MongoDB Atlas
1. Sign up at mongodb.com/atlas -> create a free **M0** cluster.
2. *Database Access* -> add a user (username + password; avoid `@ : /` in the password).
3. *Network Access* -> add IP `0.0.0.0/0` (Render has no fixed IP).
4. *Connect -> Drivers* -> copy the string, replace `<password>`, and add a database name: `mongodb+srv://USER:PASS@cluster0.xxxx.mongodb.net/jsearch`.

## 2. Push to GitHub
```bash
git init && git add . && git commit -m "JSearch v2"
git branch -M main
git remote add origin https://github.com/<you>/jsearch.git
git push -u origin main
```
`.env` is git-ignored - double-check with `git status` that it is not listed.

## 3. Deploy on Render
1. render.com -> **New -> Blueprint** -> pick your repo (it reads `render.yaml`).
2. Fill in the prompted values: `MONGODB_URI` (from step 1), `APP_URL` (the URL Render shows, e.g. `https://jsearch.onrender.com`; you can edit it after the first deploy), `ADMIN_PASSWORD` (choose a strong one).
3. Deploy. On first start `SEED_ON_START=true` fills the database with demo jobs and accounts.
4. Open the URL, click **Sign in** - the demo-account buttons appear because `DEMO_MODE=true`.

### What to expect on the free tier
- The app **sleeps after ~15 minutes** idle; the first visit takes ~30-50 s. Mention this on your portfolio ("first load may be slow").
- The disk is **not permanent**: uploaded CVs/photos disappear on redeploy or restart. Fine for a demo.
- In demo mode payments are fake, passwords cannot be changed and demo accounts cannot be deactivated.

## 4. Add to your portfolio and README
- Portfolio card: title *JSearch - Job Portal*, links **Live demo** and **GitHub**, stack *Node, Express, MongoDB, vanilla JS*, plus one line: "103 unit tests, API suite, Postman collection, CI".
- Top of README: `**Live demo:** https://jsearch.onrender.com` and the demo logins.
- Add a screenshot or two to `docs/` and embed them in the README.
- Optional: GitHub repo -> About -> Website = live URL, topics `nodejs express mongodb job-portal qa`.

## Real (non-demo) use
Set `DEMO_MODE=false`, `SEED_ON_START=false`, use persistent storage for `uploads/` (a Render disk or S3), and test eSewa in its sandbox before enabling fees.
