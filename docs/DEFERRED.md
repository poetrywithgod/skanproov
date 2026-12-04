# Deferred items (left out on purpose, to build later)

Things the designs show, or the plan calls for, that are **not built yet** and why. Nothing here is forgotten:
each has a visible reminder in the product (a "Not connected yet" card, a "Soon" item) or a
`DEFERRED(Dxx)` comment in the code. Search for `DEFERRED(` to find them. When one is built, delete its row
and its reminder.

| ID | What | Where it shows | Waiting for | Planned |
|----|------|----------------|-------------|---------|
| D02 | Top scan locations | Manufacturer Overview | Scans carry only a rough location when a customer opts in, and there is no place lookup to turn it into city names | Phase 1, Week 11 |
| D03 | "Suspected counterfeit scans" count and review link | Manufacturer Overview, Needs attention and Scan activity note | Fraud rules, alerts and cases (today only repeat scans are counted) | Phase 1, Week 11 |
| D04 | Plan and usage: plan name, monthly code allowance, batch declaration limit, usage bar | Sidebar plan card, Overview "Codes generated this month", Settings > Subscription & usage | Plans and billing; payment gateway not chosen yet | Phase 1, Week 10 |
| D05 | Seat limit on the team ("7 of 10 seats") | Team Management | Plans and billing (D04) | With D04 |
| D06 | Invitations sent by e-mail automatically | Team Management, Invite member | A custom e-mail service (SMTP); for now the administrator copies the link | When SMTP is set up |
| D08 | Billing tab: payment method, billing contact, invoices | Settings > Billing (`manage_billing`) | Payment gateway decision, then D04 | Phase 1 |
| D11 | Scheduled clean-up of expired code files | Code Management | Today files are removed only when someone opens Code Management; add a scheduled job | Before launch |
| D12 | Product and batch review by Super Admin ("Pending review") | Products, Batches | Super Admin app; today products and batches register instantly | Phase 1, Week 12 |
| D13 | Company approval from the Super Admin app | Register your Company | Super Admin app; today approved by hand with SQL | Phase 1, Week 12 |
| D14 | Subscription notifications and security notifications | Notifications | Billing (D04) and a security event source | With D04 |
| D15 | Test-print the label PDF on the real label stock | Code Management | Pilot manufacturer and label stock | Before first print |
| D16 | Blocked and Failed outcomes, and an Outcomes filter, in Audit Logs | Audit Logs table | Recording refused and failed actions, not only successes | Phase 1 |
| D17 | Security events (blocked sign-ins, devices), printing and reconciliation, SKANPROOV review events in Audit Logs | Audit Logs | Device tracking, print reconciliation and the Super Admin review exist first | Phase 1 |
| D18 | Company profile: "Request a change" (documents reviewed by SKANPROOV) and the account ID | Settings > Company profile | Change-request flow in the Super Admin app; account numbering | Phase 1 |
| D19 | Manufacturing facilities list with licence status | Settings > Company profile | Facilities are not recorded anywhere yet | Phase 1 |
| D20 | Changing the primary contact e-mail, with verification | Settings > Contact details | E-mail sending (SMTP) | Phase 1 |
| D21 | Trusted devices, session timeout, company-wide two-factor requirement, blocked sign-in alerts, "password last changed"; two-factor is not required for code generation or exports yet | Settings > Security & MFA | Device tracking; decision on making two-factor mandatory | Phase 1 |
| D22 | Notification preferences per category, in-app and e-mail | Settings > Preferences | Per-person notifications (they are company-wide today) and e-mail sending | Phase 1 |
| D23 | Regional settings: time zone and date format | Settings > Preferences | Applying a per-person setting across the portal (fixed to Nigerian time today) | Later |
| D24 | Sign-up code by SMS to the phone number | Retailer sign-up, Verify OTP | Decision (26 Nov 2026): the code goes to the e-mail address instead; an SMS provider is not chosen. The phone number is collected and stored but not verified | Later |
| D25 | Six-digit e-mailed code (instead of a link) and the "We will email you when it is approved" message | Retailer sign-up, Verify OTP and Submit for Review | Custom SMTP, so the Confirm signup template can show the code and approval e-mails can be sent; see supabase/README.md | When SMTP is set up |
| D26 | Review step design (step 4) | Retailer sign-up | Amaka's Review screen; today a plain confirmation with a summary | When the design arrives |
| D27 | Terms of Use and Privacy Policy pages (the sign-up text is not linked yet) | Retailer sign-up, Create Account | The documents themselves | Before launch |
| D28 | Contact support (WhatsApp, call or e-mail) row; the "Plan" card (Free plan, slots, Plans and billing) and "Free" pill; Password and devices (last changed, device list); phone "Verified" pill; the "technical issue" report; connection approved/declined and offline-scan notifications | Retailer Settings and Notifications | Real support contact details; decisions of 22 Oct and 5 Nov (no plan, slots or approvals); device tracking (D21); phone verification (D24); a technical-issue form; offline scanning | Later |
| D29 | Super Admin console screens: Fraud, Applications, Payment & Invoices, Staff Permission, Notification, Settings, and the Overview numbers; staff roles beyond "Administrator"; bell link; two-factor required for staff | Super Admin console (`/admin`) | Step 1 (the shell) is built; each screen comes with its own step and design. Fraud case source and staff roles are your decisions | Phase 1, Weeks 11-12 |
| D30 | Fraud case page: map of scans by city, evidence photos, the manufacturer being notified when a case is escalated (today the step is only recorded, staff contact them), the design's "Other cases" panel, and scan details beyond kind and result (a consumer is never identified) | Super Admin > Fraud > case | The map waits for scan locations (D02); evidence photos need a storage bucket; manufacturer notification needs a notification path for staff-raised cases | Phase 1, Weeks 11-12 |
| D31 | Opening a fraud case by hand, and cases from sources other than reports (repeated duplicate scans, expired-on-sale, flagged cartons). Today a case opens only when someone reports a suspected fake or a tampered seal on a code we know | Super Admin > Fraud | The designs have no screen for opening a case; which signals should open one is your decision | Phase 1 |
| D32 | The list page size is 10 (the design shows 5 of 64); the design's two filters had blank labels, so severity and status are used | Super Admin > Fraud | Amaka to confirm the page size and the filters | When confirmed |
| D33 | Fraud pop-ups: "Photos and evidence" when escalating, and the "Actions taken" boxes when closing (flag product or batch, initiate authorised recall, suspend account). They show as disabled "Not connected yet". Also the case page's product photo, "Unusual pattern" banner and the "Other cases, same product or batch" panel | Super Admin > Fraud > case | Evidence photos need a storage bucket; Super Admin recall, flagging and suspending accounts need their own rules and permissions; the pattern banner needs scan locations (D02) | Phase 1, Weeks 11-12 |
