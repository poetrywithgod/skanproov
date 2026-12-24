# Supabase setup

## Migrations

Run the files in `migrations/` in order in the Supabase SQL Editor (or with the Supabase CLI later):

1. `20261031120000_profiles.sql`: people and their profiles.
2. `20261101200000_verification.sql`: manufacturers, products, batches, codes, scans, points, notifications and the `verify_product` check.
3. `20261102060000_reports.sql`: shopper reports ("report an issue") and the `submit_report` function.
4. `20261102070000_account_deletion.sql`: `delete_my_account` and a fix so deleting an account cannot free up its codes.
5. `20261102080000_mfa.sql`: makes two-factor sign-in enforceable at the database, not just in the app.
6. `20261102090000_geotagging.sql`: the optional "GPS scan geotagging" setting and `attach_scan_location`.
7. `20261103100000_retailer.sql`: retailers, branches, manufacturer connections, cartons and carton scanning.
8. `20261105090000_manufacturer_profiles.sql`: manufacturer profile details (registered name, RC number, address, categories, brands, contact) and `get_manufacturer`.
9. `20261112100000_manufacturer_registration.sql`: the "Register your Company" details, the private `manufacturer-documents` storage bucket, document upload functions and `submit_manufacturer_application` (replaces `apply_manufacturer`). Run it after `20261106090000_manufacturer_applications.sql`.
10. `20261113100000_manufacturer_portal.sql`: links a person to their manufacturer (`manufacturer_members`, `my_manufacturer`) and adds `approve_manufacturer_application`. Until the Super Admin app exists, approve a company by hand in the SQL Editor: `select public.approve_manufacturer_application('<application id>');` (find the id with `select id, company_name, status from public.manufacturer_applications;`).
11. `20261113150000_products.sql`: product details (SKU, category, brand, picture and so on), batch units, the public `product-images` bucket, and the functions behind the Products screens (`my_products`, `my_product`, `my_product_batches`, `save_product`). Run it after `20261113100000_manufacturer_portal.sql`.
12. `20261113200000_batches.sql`: batch details (number, facility, notes, certificate), the private `batch-certificates` bucket, and the functions behind the Batches screens (`my_batches`, `my_batch`, `declare_batch`, `release_batch`). Run it after `20261113150000_products.sql`.
13. `20261113220000_code_generation.sql`: code generation runs (`code_runs`), the private `code-files` bucket (CSV and label PDF, kept 30 days), and the functions `generate_codes`, `attach_code_run_files`, `discard_code_run`, `my_code_runs`, `claim_expired_code_files`. Codes are stored as hashes only. Needs the `pgcrypto` extension (Supabase keeps it in the `extensions` schema). Run it after `20261113200000_batches.sql`.
14. `20261113230000_code_generation_json.sql`: makes `generate_codes` return all codes as one JSON value, because the API cuts lists of rows at 1,000. Run it after `20261113220000_code_generation.sql`.
15. `20261114100000_manufacturer_notifications.sql`: the manufacturer's notifications (`manufacturer_notifications`, `my_notifications`, `set_notification_read`, `mark_all_notifications_read`) and updated versions of `declare_batch`, `release_batch`, `attach_code_run_files`, `claim_expired_code_files` and `approve_manufacturer_application` that write them. Run it after `20261113230000_code_generation_json.sql`.

### Test data (development projects only)

`seed.sql` adds a made-up manufacturer, product and sample codes so the scanner has something real to
verify. Run it once, never in production. Codes to try: backup PIN `123456789012`, QR payload
`DEMO-GENUINE` (more: `DEMO-GENUINE-2` to `-5`, `DEMO-RECALLED`, `DEMO-EXPIRED`, `DEMO-UNRELEASED`).

For the retailer app, also run `seed-retailer.sql` (after `seed.sql`). It adds sample cartons. Until the Super Admin app exists, approve a new branch in the SQL Editor: `update public.retailer_branches set status = 'approved', reviewed_at = now() where status = 'pending';`

## Auth settings (Authentication in the dashboard)

**URL Configuration**

- Site URL: `http://localhost:3000` while developing, the production domain at launch.
- Redirect URLs: add `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/reset` (and the production equivalents). The second one is for password reset e-mails.

## Confirmation e-mail: current behaviour and the planned upgrade

Until the project has its own e-mail service (custom SMTP), Supabase's built-in sender is used and
its template cannot be edited. That e-mail links to `/auth/callback`, which signs the person in
automatically **only if the link is opened in the same browser where they signed up** (a Supabase
security feature called PKCE). In any other browser the e-mail address is still confirmed, but
the person is sent to the sign-in page and signs in with their password. The sign-in page says so.

When custom SMTP is set up (Authentication → Emails → SMTP Settings), switch to the cross-browser
link by setting the **Confirm signup** template body (Authentication → Email Templates) to:

```html
<h2>Confirm your email address</h2>
<p>Follow the link below to confirm this email address and finish signing up.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm email address</a></p>
```

The `/auth/confirm` route is already in the app and waits for this. `{{ .SiteURL }}` follows the
Site URL setting above, so it works in each environment.

### Making a Super Admin (until staff management exists)

The Super Admin console is at `/admin` and opens only for accounts whose `account_type` is `super_admin`. Create the account by signing up normally (any role), confirm the e-mail, then in the SQL Editor:

```sql
update public.profiles set account_type = 'super_admin'
where id = (select id from auth.users where email = 'you@example.com');
```

Signing in then goes straight to `/admin`. Use an account that is only for platform staff.

### Retailer sign-up code (needs custom SMTP)

The retailer sign-up asks for a 6-digit code sent by e-mail and checks it with `verifyOtp`. Until custom
SMTP is set up, the Confirm signup e-mail has no code in it (only the link above), so the code step cannot
be completed in a real project. When SMTP is ready:

1. Put the code in the **Confirm signup** template, for example `<p>Your SKANPROOV code is <strong>{{ .Token }}</strong></p>`. Keep the confirmation link for consumers and manufacturers (they still use it) or add the code beside it.
2. Authentication → Providers → Email: set **Email OTP Expiration** to `1800` (30 minutes, as in the design) and **Email OTP Length** to `6`.

Until then, a retailer who clicks the e-mailed link is confirmed and signed in, then lands on `/retailer/signup`, which resumes at the business details (step 3).

## E-mail sending

Supabase's built-in sender is for testing only and is heavily rate-limited. Set up custom SMTP
before real users arrive.

## Password reset e-mail

Until custom SMTP is set up, the reset link only works when opened in the same browser that requested
it (same PKCE limit as sign-up). After SMTP, set the **Reset password** template (Authentication →
Email Templates) body to:

```html
<h2>Reset your password</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Choose a new password</a></p>
```

The `/auth/confirm` route already handles `type=recovery`.
16. `20261116100000_team_management.sql`: Team Management. Four roles (admin, code_manager, compliance_officer, viewer; old `member` becomes `viewer`), member status (active/revoked), `manufacturer_invites` (link fingerprints only, 14 days), `manufacturer_activity` log, `role_can`, `require_permission`, `member_can`, `permission_matrix`, `team_overview`, `team_member_detail`, `invite_member`, `reissue_invite`, `cancel_invite`, `change_member_role`, `revoke_member`, `invite_preview`, `accept_manufacturer_invite`, `touch_member_seen`. `my_manufacturer` now also returns status and permissions. The existing product, batch and code functions are wrapped so they check the caller's role (each original becomes `<name>_core`), and the storage policies follow the same permissions. Run it after `20261114100000_manufacturer_notifications.sql`.
17. `20261117100000_overview.sql`: Overview screen. Adds `my_recent_activity(p_limit)`, which returns the latest team activity for the Recent activity panel (needs the view_audit_logs permission). Run it after `20261116100000_team_management.sql`.
18. `20261118100000_audit_logs.sql`: Audit Logs. Adds `audit_log` (one page of the activity log with filters and a total, for roles that can view audit logs), `audit_log_export` (the same without paging, up to 10,000 rows, for roles that can export; the export is logged) and `record_code_download` (logs CSV and label PDF downloads). Run it after `20261117100000_overview.sql`.
19. `20261119100000_settings.sql`: Settings. Adds the company contact columns (contact name, job title, phone, quality e-mail, website; existing companies are filled from their application), `my_company` (company profile and contact details for any active member) and `update_company_contact` (Administrator only, logged). The audit log filter also learns the new Settings group. Run it after `20261118100000_audit_logs.sql`.
20. `20261120100000_overview_scans.sql`: Overview scan activity and download links. Adds `my_scan_activity` (scans of the company's codes per day for the chart, for any active member), a `run_id` on activity entries so code-generation entries can link their files (`attach_code_run_files` now records it, and existing entries are filled in where they can be matched), and `my_recent_activity` now returns it. Run it after `20261119100000_settings.sql`.
21. `20261121100000_recall_revoke.sql`: Recall and revoke batches. Adds the reason, customer message, note and who/when columns on batches; `recall_batch`, `lift_recall`, `revoke_batch` (Administrator and Compliance Officer; each is logged and sends a notification); `batch_status_detail` for the batch page; and the verification functions (`verify_product`, `retailer_verify_carton`) now return the manufacturer's message on a recalled result. Run it after `20261120100000_overview_scans.sql`.
22. `20261127100000_retailer_application.sql`: the retailer sign-up application (`submit_retailer_application`): business type, RC number, contact person, state and LGA. Run it after `20261103100000_retailer.sql` and `20261106120000_retailer_profile.sql`.
23. `20261128100000_fraud_cases.sql`: Super Admin fraud cases. Adds `is_super_admin()`, `fraud_cases` and `fraud_case_notes` (readable only by Super Admins), `product_reports.fraud_case_id`, a trigger that opens a case (medium, unassigned) when a suspected-fake or tampered-seal report arrives for a known code, or adds the report to the open case for the same batch, and the staff functions `fraud_case_summary`, `list_fraud_cases`, `admin_staff`, `assign_fraud_case` and `set_fraud_severity` (reason required). Run it after `20261127100000_retailer_application.sql`.
24. `20261129100000_fraud_case_actions.sql`: working a fraud case. Adds `classification` and `closing_summary` on cases and the Super Admin functions `add_fraud_note`, `classify_fraud_case`, `set_fraud_status` (escalating needs a message), `close_fraud_case` (needs a classification and a summary) and `fraud_case_timeline` (scans of the case's batch, no consumer identified). Run it after `20261128100000_fraud_cases.sql`.
25. `20261204100000_fraud_popups.sql`: the fraud case pop-ups as designed. Adds the "Product leak" classification, `escalated_at` and `resolution_notes` on cases, `escalate_fraud_case` (also sends a follow-up), a new `classify_fraud_case` (optional note, or "needs more data"), a new `close_fraud_case` (final classification, summary, optional resolution notes) and `admin_staff` now returns each person's open cases. Run it after `20261129100000_fraud_case_actions.sql`.
26. `20261204110000_applications.sql`: Super Admin Applications. Adds the shared application number (AP-1001, ...), reviewer, and an "awaiting information" status on manufacturer applications and on a retailer's first branch, `application_events` (history), staff access to the `manufacturer-documents` bucket, and the functions `admin_application_summary`, `admin_list_applications`, `admin_application_detail`, `admin_assign_application`, `admin_review_application` (approve, request information, reject), `respond_to_information_request` (the applicant's answer) and an updated `my_manufacturer_application`. Run it after `20261204100000_fraud_popups.sql`. Approving a manufacturer here replaces the hand-run `approve_manufacturer_application`.
27. `20261205100000_admin_overview.sql`: Super Admin Overview. Adds `admin_overview_totals` (manufacturers, approved retailers, verified scans) and `admin_recent_activity` (latest staff actions on fraud cases and applications). Run it after `20261204110000_applications.sql`.
28. `20261209100000_overview_rework.sql`: corrected Overview, Fraud list and case page. Replaces `admin_recent_activity` (now returns a kind, title and detail, and lists new registrations) and `list_fraud_cases` (adds the batch's scan count). Adds `admin_monthly_scans` (scans per month for the Overview chart) and `fraud_related_cases` (other cases on the same batch or product). Run it after `20261205100000_admin_overview.sql`.
29. `20261210100000_billing.sql`: Super Admin Payment & Invoices. Adds `billing_plans` (Standard, Premium, Enterprise), `invoices`, `payments` and `invoice_events`, all closed to the API, and the Super Admin functions for the summary, the list, the invoice page, creating invoices, recording bank transfers, and recording send and reminder steps. Nothing is e-mailed.
30. `20261211100000_staff.sql`: Staff & Permissions and Settings. Adds staff roles (`staff_members`), invitations, `admin_change_requests` (role changes and fraud thresholds that a second Super Admin must approve), a staff activity log, `platform_settings` and per-person notification choices. `is_super_admin()` now also refuses suspended staff. New functions: `is_top_admin`, `my_staff_role`, `claim_staff_invitation`, and the `admin_*` functions for the staff list, one person, invitations, suspend, reinstate, remove, revoke a session, role requests and settings. It also rewrites `admin_create_invoice` (grace period from Settings) and `admin_send_reminder` (maximum reminders). Needs the billing migration first. Nothing is e-mailed.
31. `20261212100000_staff_notifications.sql`: Super Admin Notifications. Adds `staff_notifications` (closed to the API), the role-to-screen helper `staff_role_can`, `notify_staff`, triggers on fraud cases, applications, invoice events, change requests and staff events, `refresh_staff_alerts` for overdue items, and `admin_notification_summary`, `admin_list_notifications`, `admin_set_notification_read`, `admin_mark_all_notifications_read`. Run after `20261211100000_staff.sql`.
32. `20261222100000_single_use_codes.sql`: a code is used up by its first scan (with or without an account); every scan is logged, with a location when the browser allows it; location is on by default. Adds `my_batch_scan_counts` and `my_batch_scans` for manufacturers. Apply it together with the matching app release, since `verify_product` and `attach_scan_location` change signature.
33. `20261222110000_branding.sql`: company logo, product logo and product website. Adds `my_company_logo`, `set_company_logo`, `my_product_branding` and `code_links` (websites shown on a genuine result); `save_product` now saves the logo and website. Run it after `20261222100000_single_use_codes.sql`.

`20261224100000_directories.sql`: company lists. `admin_list_manufacturers` and `admin_list_retailers` (Super Admin, Onboarding Officer and Support Officer) and `my_retailers` (a manufacturer sees the approved shops connected to it). Run it after `20261222110000_branding.sql`.
