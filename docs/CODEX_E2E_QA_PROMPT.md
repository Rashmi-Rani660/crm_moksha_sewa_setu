# Codex task — end-to-end QA of Moksha Sewa (local): Website → CMS Admin → CRM

You are a **QA tester**, not a developer. Test the running local system end to end, exactly as a real visitor, an office admin and a CRM user would, and **write down every issue you find**. Do **not** change any code, `.env` file or configuration, and do not fix anything — report only.

Start with **Volunteer** and **Donation** (Phases 1 and 2) and finish them completely before anything else.

---

## 0. The system (all local)

| App | Folder | Start | URL |
|---|---|---|---|
| Backend API (CMS + CRM) | `moksha-backend` | `npm run dev` | http://localhost:5003/api/v1 (CRM: `/api/v1/crm`) |
| Public website | `moksha_clone_voyage` | `npm run dev` | http://localhost:3000 |
| CMS Admin | `moksha-admin` | `npm run dev` | http://localhost:3001 |
| CRM "Sewa Setu" | `crm_moksha_sewa_setu` | `npx next dev -p 3002` | http://localhost:3002 |

If an app is already running on its port, use it; do not start a second copy.

How data moves:
- Website forms → backend → **CMS** database records (Admin shows them).
- Every form also sends **2 emails** (person + admin, branded "Moksha Sewa" design) and **2 WhatsApp messages** via Opus (person + `ADMIN_WHATSAPP_NUMBER`). Newsletter has no phone, so the person gets e-mail only.
- **CRM sync jobs (every ~60 s)** copy CMS data into the CRM: website volunteers → CRM Volunteers, website sewa requests → CRM Requests, website enquiries/chats/calls → CRM Communication inbox, donations → CRM Finance (read-only).
- The CMS is never written to by the CRM, except CRM tasks sent to the mobile app.

## 1. Safety rules (must follow)

1. **Local dev database only.** Before testing, check the backend start-up log: the connected database must be **`mokshasewa_crm_dev`**. If it shows `mokshasewa` (live), **stop immediately** and report it. Never touch the live database.
2. Do not edit `.env` files or code. Do not run seed/migration/repair scripts, except `npm run seed:crm-dev-users` in `moksha-backend` **only if** the CRM dev logins below do not exist (that script refuses to run on the live DB).
3. Do not delete data. At the end, list every test record you created (IDs / numbers) so the owner can clean up.
4. **Real messages are sent.** Use only this test identity in every form so emails and WhatsApp reach the owner:
   - Name: **Manish** (variants like "Manish QA Volunteer" are fine)
   - Mobile / WhatsApp: **9568259784**
   - E-mail: **officialmanishsirohi.01@gmail.com**
   Never type real third-party people's data.
5. Payments: Razorpay is in **test mode** (`rzp_test_…`). Use Razorpay test methods only (UPI `success@razorpay` / `failure@razorpay`, or a Razorpay test card). Never enter a real card.

## 2. Logins

Read secrets from `moksha-backend/.env` — do not print them in the report.

| Where | Who | How |
|---|---|---|
| CMS Admin (3001) | Admin | `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` |
| CRM (3002) | Super Admin | mobile `CRM_SEED_SUPERADMIN_MOBILE`, password `CRM_SEED_SUPERADMIN_PASSWORD` |
| CRM | Admin | `9000000002` / `DevAdmin@123` (second admin for maker-checker: `9000000004` / `DevAdmin@123`) |
| CRM | User | `9000000003` / `DevUser@123` |
| Mobile-app API (volunteer) | the volunteer you registered | `POST /api/v1/auth/otp/send` `{ "phone": "9568259784" }` then `POST /api/v1/auth/otp/verify` — in development the code `123456` is accepted |

CRM sign-in asks for a one-time code on a new device. The code goes out through the backend's OTP provider; if it does not arrive, look for it in the backend console. If you cannot get past it, note the exact step and message in the report, then ask the owner.

## 3. What to check on every step

- **Function:** the action works, the right record is created/changed, success and error messages are correct and human-readable.
- **Data match:** the same values appear correctly on the Website confirmation, in the emails, in WhatsApp, in CMS Admin and in the CRM (names, phone, email, city, amounts, IDs, dates/times in India time). Note any field that is missing, blank, wrong, masked when it should not be, or shown raw (e.g. `SERVICE_DELAY`, `undefined`, `NaN`, `[object Object]`, `—` where data exists).
- **Validation:** empty required fields, invalid phone/email/pincode, too-long text, wrong file type / oversized file, double-click submit, duplicate submission.
- **UI:** layout breaks, overlapping text, cut-off tables, wrong spacing, buttons that do nothing, broken links/images, console errors (open DevTools: Console + Network — record failed requests with status code and message), mobile width (390 px) and desktop (1366 / 1920 px).
- **CRM layout:** on desktop the sidebar and top bar must stay fixed and the footer must stay at the bottom while only the page content scrolls.
- **Permissions:** a CRM User/Admin must not see or do Super-Admin-only actions; disabled buttons should look disabled.

## 4. Phase 1 — Volunteer (do first)

1. **Website** `/volunteer`: open the form, check every field, label, dropdown and help text. Try the validation cases. Then submit a complete registration with photograph + ID proof (small JPG/PDF) using the test identity.
   - Expected: success message; volunteer code `VOL-…`.
2. **Emails** (`officialmanishsirohi.01@gmail.com` and the admin inbox): "Your Registration Has Been Successfully Submitted!" to the volunteer, "New Volunteer Registration Received" to the admin. Check every value, images, icons, links ("View" documents open), and that nothing looks broken (also check in Outlook if available).
3. **WhatsApp** (9568259784 and the admin number): "Namo Gange Namaskar, Manish ji …" to the volunteer, "NEW VOLUNTEER REGISTRATION" to the admin, plain professional text, correct values.
4. **CMS Admin** → Volunteers: the record is listed; open it — all fields, photo, ID proof, print and PDF work; change status (Active/Inactive) and Office Use (verified, role, area, joining date) and confirm they save.
5. **Mobile-app login** (API, see §2): OTP login works for the new volunteer; `GET /api/v1/volunteers/me` returns the profile; `GET /api/v1/volunteers/me/assignments` works. Note: the account is active immediately after registering (no approval gate) — confirm and record it.
6. **CRM** (wait ~1–2 min for sync), as Super Admin and as Admin: Sewa Operations → Volunteers (SA-022 / AD-026). The volunteer appears with correct data. Walk the onboarding: screen → consent → induction → verify ID → activate (maker-checker where required). Assign the volunteer to a case if possible.
   - Confirm and record these suspected gaps: (a) activating/verifying in the CRM does not change the CMS record or the mobile app; (b) an assignment made in the CRM does not appear in the app (`/volunteers/me/assignments`).
7. Duplicate check: register again with the same phone/email — expect a clear "already exists" message.

## 5. Phase 2 — Donation (do second)

1. **Website** `/donation`: check amounts, cause/campaign, one-time vs monthly, PAN / pincode, dedication, anonymous option, validation.
2. Pay a **one-time** donation with Razorpay test **success**. Expected: success screen; receipt number.
3. Pay one with Razorpay test **failure** (or close the checkout). Expected: clear failure message, no "thank you" email/WhatsApp, donation not shown as successful anywhere.
4. Try **monthly** (recurring) if the form offers it; record exactly what happens.
5. **Emails / WhatsApp**: "Your Donation Has Been Successfully Received!" + admin "New Donation Received"; amount in ₹, cause, receipt number, PAN masked, 80G line correct.
6. **CMS Admin** → Donations: the donation, donor and receipt are correct; status SUCCESS; amount matches.
7. **CRM** → Finance & Donations (SA-039 Finance Command, SA-040 Donations, SA-041 Receipts; AD-040/041): the donation appears (read-only from CMS); totals and receipt match; reconciliation actions (match / exception) work and do not change the CMS.

## 6. Phase 3 — the other website forms (after 1 and 2 are fully done)

For each: website form → success → 2 emails + 2 WhatsApp → CMS Admin → CRM.

| Form | CMS Admin | CRM |
|---|---|---|
| Contact enquiry | Enquiries | Communication Hub inbox (check the **mobile and e-mail are readable**, not encrypted text) |
| CSR enquiry | Enquiries | Communication inbox, category CSR |
| Partnership enquiry | Enquiries | Communication inbox, category Partnership |
| Unclaimed-body sewa request (with document) | Enquiries | Communication inbox, priority CRITICAL |
| Sewa assistance request (normal + emergency) | Requests | Requests (SA-013 / AD-011), correct priority |
| Newsletter | Newsletter subscribers | (no CRM record expected) — e-mail only to the person |

## 7. Phase 4 — CRM screens changed recently (quick but complete)

Super Admin: SA-061 Knowledge Base, SA-062 Complaints, SA-063 Security Command, SA-064 Sessions, SA-065 Devices, SA-066 Incidents, SA-067 Export Control, SA-068 Consent & Privacy, SA-069 Backup Dashboard, SA-070 Backup Schedule. On each: every button does something sensible (or is clearly disabled), Filter/Export work, numbers match the data, no demo/placeholder values remain, pop-up windows open (allow pop-ups), and errors are readable.

## 8. Report

Write the report to `QA_REPORT_<YYYY-MM-DD>.md` in the workspace root (`D:\Current Company Projects\mokshaSewa`) and keep screenshots in `qa-screenshots/`.

1. **Summary**: what was tested, pass/fail per phase, blockers.
2. **Issues table**, most severe first:

| # | Severity (Blocker/High/Medium/Low) | Area (Website/CMS/CRM/Email/WhatsApp/Mobile API/Backend) | Page / URL | Steps to reproduce | Expected | Actual | Evidence (screenshot, console/network error, record ID) |
|---|---|---|---|---|---|---|---|

3. **Data-match table** per form: the value of each key field on Website / Email / WhatsApp / CMS / CRM, marking mismatches.
4. **What worked** (checklist).
5. **Test data created** (all IDs/numbers) for clean-up.

Be precise and factual: one issue per row, exact texts and URLs, no guesses presented as facts. If something could not be tested, say why.
