# SALES Feedbacks

Sales-feedback features, built on top of the existing Lab Portal. Everything is contained in this folder. **No file outside it is modified:** no routes, shared components, styles, configs or deploy settings.

## Run it
Run from the repo root:

```bash
npx vite --config "SALES Feedbacks/vite.config.ts"
```

Then open http://localhost:5180. It shows the real portal select screen with one extra card, **Growth Team Feedback**. That card opens this work at **`/growth`**: a copy of the Lab portal with every Sales Feedbacks feature. Sign in with any email if asked; "Use demo account" fills one in.

Everything else is the real, unchanged app, including the real **Lab Portal at `/lab`**. None of the Growth work shows up there:
- **Cases:** Growth's cases (inbox and website drafts, the Design Studio demo cases, and cases confirmed in Growth) are moved out of the shared case list when you leave `/growth`, and put back when you return (`growthIsolation.ts`).
- **Bell:** its notifications are removed when you leave `/growth`.
- **Links:** existing portal links to `/lab/...` that you click inside Growth (for example the scanner and email notices on Cases) stay inside `/growth`.
- **Moving around:** Log out and Switch portal return to portal select.

The sandbox has its own Vite entry (`index.html`, `main.tsx`, `vite.config.ts`, `tailwind.config.js`) and runs on port 5180. It's separate from the portal's `npm run dev` on 5173, which stays untouched. Because it's a different origin, its localStorage is separate too, so sandbox data never shows up in the real portal.

Type-check the folder:

```bash
npx tsc -p "SALES Feedbacks" --noEmit
```

Three errors from `src/app/components/AddPracticeModal.tsx` already exist in the repo. They aren't from this folder.

## How it reuses the portal
The portal is treated as **read-only**. Its modules are imported, never edited:

| Piece | Reused from `src/app` |
|---|---|
| Shell: sidebar, header, notifications, user menu | `components/Layout` (`portal="lab"`) |
| Lab page routing | Same URL ↔ page mapping as `LabApp.tsx`, copied into `LabPrescriptionInboxApp.tsx` |
| Overview, Invoices, Analytics, Messages, Notifications | The real pages, unchanged |
| Cases list | `pages/CasesPage` (`portal="lab"`) |
| Draft review | `pages/QuickCreateCasePage` (`prefillDraft`, `counterparty="lab"`) |
| Existing Settings tabs | `pages/SettingsPage` (`portal="lab"`) |
| AI drafts storage | `data/createdCases` (`addCreatedCase` / `removeCreatedCases`) |
| Primitives | `Button`, `Modal`, `Toggle`, `AiSparkle`, `useToast`, `useAuth` |

## Lab prescription email inbox
1. **Settings → Prescription Email Inbox.** A new tab in the lab Settings sidebar. It contains:
   - the lab's unique inbox address with a Copy button
   - send-from-phone steps
   - who currently receives draft-ready emails, with a link to manage notifications
   - an inbox activity log, with "Preview email" and "View photo" for each entry
2. **Settings → Notifications → "Prescription Email Inbox" category.** It sits under the real categories, with the same In-App / Email toggles and All / None controls. Each user sets their own preferences, so any number of people can nominate themselves:
   - **AI Draft Ready for Review:** every draft made from the inbox.
   - **Draft Ready: Photos I Sent:** drafts from photos you emailed yourself.
   - A footer shows who else on the team receives draft-ready emails.
3. **Cases.** "Email a prescription photo" simulates a lab user emailing a photo. AI "reads" it for about 2.5 seconds. A draft case (`SF-RX-…`, status Draft, source Email, with the AI badge) then appears in the real Cases list.
4. **Draft-ready email.** It's sent to everyone with that email preference on. "Last notification" previews it, including a photo thumbnail. "Review draft" opens the draft.
5. **Review.** Clicking the draft opens the existing QuickCreate screen with the AI-prefilled fields. The prescription photo viewer opens by itself the first time, and the photo dock (bottom-left) reopens it later. The viewer shows every page, with a page strip, previous / next, ←/→ keys, zoom and rotate. Submitting creates the case, and the inbox draft is removed.

"Reset demo" removes all `SF-RX-` drafts and clears the inbox log.

### Sample prescription photos
The photos are in `lab-prescription-inbox/assets/rx-<sample>-p<page>.jpg`. They're generated locally by `lab-prescription-inbox/scripts/generate-rx-photos.mjs`:
1. It draws a UK-style lab prescription pad.
2. It fills it in "by hand": handwriting fonts, ticks, circled teeth, rubber stamp, signature.
3. It "photographs" it on a desk: tilt, shadow, uneven light, grain and a fold crease.
4. It rasterises the result with macOS Quick Look and `sips`.

All names and numbers are fictional. The veneers sample has **2 pages**: the form, plus the back with a sketch.

Regenerate on macOS:

```bash
node "SALES Feedbacks/lab-prescription-inbox/scripts/generate-rx-photos.mjs"
```

## Design Studio: case-level design review and sign-off
A lab shares the link its CAD or planning software produces, such as an exocad webview, 3Shape Communicate, Medit Link, ClinCheck, Spark, uLab or Blue Sky Plan. The dentist reviews it from a secure link with **no account**:
1. They orbit the 3D view and **capture** it.
2. They mark it up with pen, highlighter, ellipse, arrow and text.
3. They comment, tag FDI teeth and **@mention** Anas, Mark or Lorna.
4. They approve or request changes.

Every submission writes an immutable sign-off record: who, when, and the version hash. For V2 onwards, the dentist gets **compare mode**: V1 is locked and V2 is live, linked orbit is on, and clicking a V1 capture flies both canvases to it. A carry-forward checklist blocks Approve until every V1 point is confirmed.

| Where | URL |
|---|---|
| Lab Studio, smile design demo | `/growth/cases/SG-2026-0481/studio?demo=1` (`?demo=1` shows the Smile design / Aligner plan switcher and Reset demo) |
| Lab Studio, aligner demo | `/growth/cases/SG-2026-0506/studio?demo=1` |
| Dentist, Case A V2 (opens in compare mid-flow) | `/review/rv_8kq2m4x9` |
| Dentist, Case B V2 (ClinCheck fallback, stage scrubber) | `/review/rv_3fp7w2c5` |
| Expired link | `/review/rv_expired01` |

There are two ways in from the lab portal:
- **Design Studio bar:** above Cases. The two demo cases also join the real Cases list, with the status Sent for Review.
- **Dock:** on the case detail page.

Submitted reviews push into the bell (`MOCK_NOTIFICATIONS`) at runtime. The lab and dentist tabs stay in step through localStorage `storage` events, so the link card flips to "Opened just now" live.

**Inside the case page.** Open any lab case with a design-type service (Clear Aligners, Veneers, Crown, Bridge or Retainer). The per-service menu (Details / Invoice / Shipping) gets a **Design review** item:
- **If a design exists,** the item shows the latest version, live link card, viewer, decision and sign-off, the dentist's captures with lab replies, and their files.
- **If there's no design yet,** it shows **No design shared yet**, with a **Share a design** button.
- It links to the full Studio page, which returns with **Back to case**.

**Sharing without a link.** The share modal has a **Paste a link | Upload files** switch:
- **File types:** STL (ASCII and binary), OBJ, PLY (ASCII and binary), PNG, JPG, WebP and PDF.
- **Size limit:** up to 50MB each. Anything else is rejected with a message.
- **Viewing:** meshes are parsed in the browser (no dependencies) and rendered in the same viewer, so orbit, capture and compare all work. Images open on an image stage where they can be captured and marked up. PDFs open in a new tab.
- **Mixed uploads:** a version with both a mesh and images gets a **3D model | Images** switch.
- **Storage:** files are stored in IndexedDB on this origin.

**Clinician uploads.** On the review link, the dentist can attach files in two ways:
- **Per capture:** with the **Attach** button, drag-and-drop, or ⌘V into an open capture.
- **For the whole review:** from **Attachments for the lab**.

The lab sees them under each capture, plus **Files from Dr. …**. Share next version lists them, with **Include in the next version**, and the bell notes how many files were attached.

**Code** (`design-studio/`):
- `data/designStudio.ts`: types, `PROVIDERS` and `detectProvider`, and the seeds
- `store/studioStore.ts`
- `viewer/`: `archModel.ts`, a procedural FDI arch; `renderArch.ts`, a canvas 2D renderer with no dependencies; `DesignViewer.tsx`, with ScanViewer's chrome copied; `StageScrubber.tsx`
- `markup/`
- `review/`: the dentist page
- `studio/`: the lab page, the share modal and the link card

## LabLink (the lab's website form)
LabLink is one branded link that each lab puts on its website, in email signatures and in auto-replies. It replaces the per-case clinician upload links, which have been removed. The aim is to stop dentists using WeTransfer and Dropbox. A dentist first picks what they're sending.

**A new case** (four steps):
1. About you: name, GDC number, practice, email and phone, plus the **delivery address** (practice address, town / city and postcode, all required).
2. Patient: name, date of birth and an optional clinic reference.
3. Prescription: the service, then the fields that service has turned on in the lab's **Prescription Builder**, plus files.
4. Review & send, with a consent checkbox.

It becomes a **draft** for the lab to check and confirm (see the next section).

**Files for an existing case** (two short steps):
1. **Details:** your name and the patient's name are required. Practice, email, a **case or scan reference** and the service are optional.
2. **Files & notes:** at least one file and a note are both required. Sending confirms the dentist can share them; there's no checkbox.

**"Other":** both modes always offer it as a service, for something the lab hasn't listed. A new case then asks "What do you need?", which is saved as "Requested item" on the order form.

Where the files go (`intake-form/fileMatching.ts`):
- **Exact reference:** the files **sync straight into that case**, and the bell says so. If a practice is given it must match; without one, the patient's name must match the case.
- **Anything less certain:** a **draft** row appears in Cases (`SF-WEB-F…`, service "Additional files"). Opening it shows the **Match files** screen (`intake-form/MatchFilesPage.tsx`):
  - what was sent, and the sender checks
  - up to three likely cases, each with its score and "Matched because" reasons. These use the portal's own `RescanMatchCard`, unchanged.
  - a search box for any other case
  - **Attach to {case}**, **Not a match**, or **Create a new case from these**. Use the last one when the original case never arrived (e.g. the scan didn't come through). It makes a LabLink new-case draft prefilled with the patient, dentist, practice, notes and files, marked "from WEB-…".
- **Like rescan detection,** nothing fuzzy is ever attached automatically.
- **Scoring:**
  - patient name (typos allowed): 35
  - practice ("SG Manchester" matches "Smile Genius Manchester"): 20
  - dentist surname: 15
  - service: 10
  - teeth: 10
  - case still open: 10
  - Equal scores go to the most recent case.

Applies to both kinds:
- **Files accepted:** DICOM files or folders, ZIP, STL / PLY / OBJ, images and PDF, up to 500MB each.
- **Spam checks:** a honeypot field and a 3-second minimum fill time quietly drop bots.
- **Address:** `/lablink/:slug`; `?mode=files` opens on "files" and `?embed=1` is for iframes. The old `/intake/:slug` redirects.

**Settings → LabLink (website form):**
- branding: logo, name, welcome line and accent colour
- which services are offered
- the link, embed code and button code
- a live preview
- recent requests, with their status (Draft, Confirmed, Synced by reference, Matched by the lab, Waiting to be matched)

**Case attachments** (`intake-form/CaseAttachmentsOverlay.tsx`):
- **What it lists:** the case page's **Attachment files / Scans** card shows the case's own files, labelled by where they came from (e.g. "iTero scanner"), plus everything LabLink added. Each LabLink file is labelled with the sender and how it was matched.
- **Filters:** by type (Scans · CBCT / DICOM · Photos · Documents) and by source (Scanner · LabLink · Lab).
- **Notes:** the dentist's notes sit above the list.
- **Deep link:** `?sf=attachments` scrolls to the card.

**Examples:**
- **WEB-0009:** files for "Marcus Reid", with no reference, waiting to be matched. The likely cases are CASE-RS-2004 and CASE-RS-2003.
- **WEB-0010:** files quoting ITR-CASE-55984, synced into **CASE-RS-2002**: a shade photo, a CBCT series and a PDF.

## LabLink new cases: draft to confirmed case
- **Example requests:** two are added automatically (`intake-form/intakeDemo.ts`):
  - **WEB-0005**, a draft that has just come in: a zirconia crown LL6 from an unverified dentist at an unknown practice, with lower and upper arch scans and a pre-op photo.
  - **WEB-0004**, already confirmed as case **SG-2026-0519**: six e.max veneers 13–23 from Dr. Murphy, with arch scans, smile and shade-tab photos and a signed mock-up approval PDF.
- **Draft screen:** the draft opens on the usual draft screen, but its source pane shows what was actually submitted instead of the email mock:
  - the checks to do first (GDC register, new practice)
  - the **Smile Genius order form**
  - the attachments
  The header pill reads "Website draft" and the tab reads "Website form" (`intake-form/IntakeFilesDock.tsx` + `sandbox.css`).
- **Confirming:** when the lab confirms with **Create case**, the draft becomes a real case. On that case, the order form panel gets a **LabLink form** tab next to the Smile Genius **Order form** and **Lab Documents**, with its own Print (`intake-form/CaseOrderFormTab.tsx`).
- **Deep links:** `/growth/cases/<id>?sf=order | design | files` opens that case-page item. What's new links to the draft, the confirmed case and its order form.

## Bulk Actions (`bulk-actions/`)
Everything works on what's ticked.
- **Cases:** tick rows and the list's own blue bulk bar gains three buttons.
  - **Accept:** opens the portal's own bulk status modal with **In Production** ("Accepted by Lab") picked, so its override reasons, CareStack hooks and confirmation apply.
  - **Download files.**
  - **Print order forms.**
- **Drafts:** the list can't select drafts, so the sandbox adds its own checkbox to draft rows (`DraftCheckboxes.tsx`). Ticked drafts get a blue bar with **Move to Received** / **Accept** (each makes a real case as New or In Production), plus Download and Print. Drafts and cases are never ticked together, and "Select all drafts" is on the top bar.
- **Download** (`BulkDialogs.tsx`, `zip.ts`): only the ticked cases. Choose:
  - what to include: scans, CBCT / DICOM, photos, documents, the Smile Genius form, the original form, the file list
  - folder names: Case ID, Case ID + patient, or Practice / Case ID
  - one ZIP, or one per practice

  The button shows the file count and approximate size.
- **Print:** only the ticked cases, with one question: the Smile Genius form, the original order form, or both. The original is the scanner order form (built from the case's scanner details), the LabLink form, the email, or the prescription photo. Cases with no original print their SG form or are skipped, and the order can be set.
- **Lab-branded SG order form** (`printForms.tsx`): the lab's logo top left and name top right (from Settings → LabLink; initials on the lab's colour without a logo), a small Smile Genius mark at the bottom. It's laid out as a table, so the header and footer repeat on every printed page. The same form goes into downloads.
- **Saved defaults** (`bulkDefaults.ts`, per lab user): every dialog has "Remember these choices" and opens with them next time. **Settings → Bulk Actions** shows, edits and resets them.
- **Deep links:** `?bulk=drafts` ticks every draft; `?bulk=download|print&ids=A,B` opens that dialog.

## Forwarded emails (`forwarded-email/`)
- **Every email becomes a draft:** the prescription inbox address takes any dentist email; photos of paper prescriptions still become AI drafts. Each other email becomes a **draft** in Cases straight away (`SF-FE-…`), filled with what was read from it: patient, practice, service, teeth, shade, material, order type, and a needed-by date from phrases like "end of next week".
- **Opening the draft** shows the **Email draft** screen (`EmailDraftPage.tsx`):
  - **Create a new case:** opens QuickCreate, whose source pane shows the **real email** (sender, forwarder, text, attachments, what was read), with no mock prescription and no LabLink. The order type is set from the email. The clinic is picked when exactly one matches the practice; otherwise the pane lists the matches for the lab to choose. On Create case, the case is linked to its email and gets an **Email** tab next to Order form / Lab Documents. The email's files show under Attachment files / Scans → Email, and bulk print uses the email as its original.
  - **Add to an existing case:** the email's files and text go to that case's attachments and the draft is removed. A reference in the email (case ID or scanner ref) matches the case directly; otherwise suggestions use the LabLink matching.
  - **Dismiss.**
- **All email drafts** are listed at `/growth/cases/emails`.
- **Examples:**
  - Isabella Hughes: a draft to add to CASE-RS-2002
  - Liam Foster: a draft to make into a new case
  - Hannah Price: already added to SG-2026-0519
  - Chloe Bennett: already made into SG-2026-0527, with its Email tab
  - "please see attached": search or dismiss

## One version (`portalVersion.ts`)
There is no version switch any more: what was V2 is simply the portal (the case handoff workflow plus Billing below). `getVersion()` always answers `v2`, so code written for the switch keeps that path; `setVersion` and `?v=` links change nothing. The older Billing designs (`lab-billing/v1/`, BillingV0 in `BillingApp.tsx`) stay in the folder but are no longer reachable. `growth-portal/VersionSwitch.tsx` is no longer mounted.

## Lab Case Handoff Workflow (`case-workflow/`)
From "Lab Case Handoff Workflow — Spec (Draft)", 23 Nov 2026, MVP. Store `workflowStore.ts` (`salesFeedbacks.workflow.v1`): one **service** per service item (UI says "service", never "line"; the code calls it `Line`), each with its own status (`STATUS`: lab label, what the clinic sees, practice notified), route stage, owner, requested delivery date, hold, reworks. Routes (`DEFAULT_ROUTES`, Quality Control always last) per service (`defaultRouteFor`); assignment per stage: a person, the same person continues, or anyone (team queue). Demo staff and PINs in `STAFF`.
- **Actions:** accept (every service into its first stage), pick up / take over (logged), Done → next (bulk; auto-assign), skip a stage, block (On Hold Lab with a reason / On Hold Practice, practice notified) and release, send back (reason, rework, note pinned to that stage), Passed QC → Mark shipped → Delivered.
- **Notes:** internal vs to the dentist, whole case or one service, pinned to a stage; with note acknowledgement on, the owner ticks unread notes before the service can move (`needsAck`).
- **Screens:** My queue (`QueuePage.tsx`, also the filtered service lists behind dashboard numbers via `?filter=`), Delivery calendar (`CalendarPage.tsx`: drag a card to a day or to No date set → `setRequested(…, via)`, logged with old and new date; multi-service cases get violet-edged cards with "1 of 3 services" and Open full case; Shipped/Delivered column newest first, hideable, `salesFeedbacks.calendar.showDone`), case page dates and timeline (`CaseDeliveryDates.tsx`: the header's Delivery Date shows the service's date, or a Delivery dates cell per service, and the Case Timeline modal gets a Lab workflow section; both placed at runtime, CaseDetailPage unchanged), the case's Workflow drawer (`CaseWorkflowDrawer.tsx`, `?sf=workflow`), bench mode (`BenchPage.tsx`, `/growth/bench/:lineId`, name + PIN), dashboard blocks above Overview (`DashboardBlocks.tsx`), Settings › Workflow (`WorkflowSettings.tsx`), sidebar items (`NavItems.tsx`).
- **Billing:** in V2, `syncAll` no longer invoices on Shipped; `invoiceServiceLine` → `createLineInvoice` raises one invoice per service (`invoice.lineOf`) when it's Delivered.
- **Demo limits:** dates are the demo's own (around today); the docket QR is a "Scan" link (no QR library); the case list's own status dropdown is unchanged (service statuses live in the workflow store); the Cases list's Delivery Date column still shows the case's original date.

## Billing V1 · Lab operations (`lab-billing/labops/`) and the V0/V1 switch
Billing now has two designs, switched with the **V0 · Invoicing / V1 · Lab operations** pill at the top of Billing and on What's new (`labops/VersionSwitch.tsx`; saved in localStorage `salesFeedbacks.billingVersion`, `?bv=v0|v1` sets it, default V1). A `?scenario=` link opens V0; a `?sim=` link opens V1. In V1, a real portal case's Billing tab points to V1's sandbox cases (`labops/CaseTabNotice.tsx`); in V0 it is unchanged.

- **Built from** "Lab operations in the portal: end-to-end build spec": catalog with routes and prices, departments and access levels, customers and who pays, setup steps 0 to 8 plus two switches, pricing (lowest wins, with "Why?"), billing at ship, by stage or Bill now, month-end accounts, statements with reopen and regenerate, money in, credit control, Xero or "Not connected".
- **Sandbox**: two labs, Northfield (already on Smile Genius) and Coastline (brand new), each with a sandbox clock that plays the January month event by event (`script.ts`). Store `labops/store.ts`, localStorage `salesFeedbacks.labopsV1`. Rules in `engine.ts`, data in `seed.ts`, plain words in `words.ts`, shared UI in `kit.tsx`, screens in `screens/`.
- **Viewing as**: Admin, Full view (with or without prices), Assigned (bench) and Accounts. People who don't see prices never see a £ sign, and their shipments go to Ready to send.
- **Billing area only** (round 2, spec rev 125): nav is Home · Invoices · Accounts · Statements · Money in · Insights, plus a quieter "Set up" group (Catalog and prices · Customers); setup and settings are in Settings (round 3). Cases and My work are out of the nav (routes still work); Settings is billing only; production setup is folded into "Release 2". New: Drafts tab and New invoice, Accounts with Record payment / Add credit / New invoice / Statement to date for a practice or a self-paying dentist, account numbers, price bands, automatic add-ons, set-day terms, delivery per dentist, automatic hold when over the limit, £0 invoices kept out of Xero, Xero/Revolut bank feed with payer matching by invoice number, name or account number, and unmatched payments on To do.
- **Round 3 (lab feedback)**:
  - **Case › Invoice** (`labops/CaseInvoiceSlot.tsx`, `labops/caseInvoice.ts`): on a real portal case, the native Invoice section now starts with the invoice to the practice, drafted from the case's services when the case comes in and priced by Northfield's catalog and lists (portal practices and dentists share its names; others get main-list prices). Qty, typed prices, added lines and extras, and a product for an unknown service are kept per case (localStorage `salesFeedbacks.caseInvoicesV1`). Unknown services and materials are questions, not guesses. Supplier invoices stay below. Attached at runtime like Design review; V1 only (V0 keeps its Billing tab). `?sf=invoice` opens it.
  - **Settings › Billing and invoicing** (`labops/BillingSettingsTab.tsx`, tab added in `lab-prescription-inbox/settings/LabSettingsWithInbox.tsx`): setup checklist, billing rules, payments and reminders, your business, accounting, emails and suppliers moved out of Billing. `url.setup()` / `url.settings()` point here; old `/billing/setup` and `/billing/settings` links redirect. Billing has a "Billing settings" button.
  - **Catalog › Extras › New extra** and **suppliers on route steps** ("Add or manage suppliers…" in each step's Supplier box; also in Setup step 1 and Settings › Billing › Suppliers). Store: `addExtra`, `addSupplier`, `updateSupplier`, `removeSupplier`.
- **Insights** (ported from V0): whole lab / practices / dentists, period picker, who to call and why, drill-downs with possible reasons, and a Reports tab with the 10 release-1 reports (CSV export). Data from `insightsData(l)` and `seed.historyFor`.
- **Simulations** (`scenarios.ts`, `Walkthrough.tsx`) in two sections, shown separately on What's new (`labops/WhatsNewBilling.tsx`):
  - **Client demos** (9 simulations, 41 variations): first-time setup for an existing lab (global, group, practice and dentist prices, bands, Xero, rules, go live), tracking Xero payments and reconciling them (one variation per matching rule, unmatched, CSV without Xero), statements / new invoice / record payment / add credit for a practice or a self-paying dentist, plus right price, ship and invoice, fix a mistake, credit control, Insights, who sees what.
  - **Team training** (10 simulations, 23 variations): every step has a "How it works" panel with the rule, what it reads, what it gives and where it lives in the code (model, pricing engine, billing points and rounding, invoice split and postage, versions, corrections, statements, allocation, access and limits, a new lab with nothing connected).
  - Every step highlights the real screen and has Next/Back; many have "Do it for me". Bank-feed variations start at event `a-0210-feed` (10 Feb).
- **Numbers it reproduces**: Simulation A (INV-2418 £87.80 … INV-2427, ST-1201 to ST-1248, CN-0040 and ST-1249 replacing ST-1207, £616.43 allocation) and Simulation B (INV-1001 to INV-1005, ST-1001 £935.00, £640 to the opening balance).

## Billing V0: Lab Invoicing V3, the scenario plan (`lab-billing/v3/`)
The previous design, kept for reference as **V0** (`BillingApp.tsx` and the case page's Billing tab via `CaseBillingTab.tsx`, when V0 is chosen). What's new keeps its six scenarios under a "V0 · previous design" band. Built from the "Lab Invoicing — V3 (scenario plan)" doc, on its **own sandbox lab** (`v3/store.ts`, localStorage `salesFeedbacks.invoicingV3`), separate from the V1/V0 billing store, so nothing here touches V1's data.

- **Tabs** (`v3/BillingV3.tsx`): Home · Invoices (Draft, Ready to send, Sent, Paid, Credit notes) · Accounts · Statements · Insights · Prices · Settings. Before go-live, Home is the "Invoicing is here" card → Setup.
- **Home** (`v3/Home.tsx`): three numbers (Owed to you with overdue in red, Paid this month, Ready to send); To do with at most five kinds (Send all, Allocate, statements near statement day, Decide, Chase) plus due note reminders; "Nothing needs you" when empty; one accounts table with a health chip. The account page uses the same shape (`v3/Accounts.tsx`).
- **Pricing**: the draft invoice is born when the scan arrives, priced from the account's own list if it has the item, else the main list; each line says where its price came from; locked on the received date; promotions off (`v3/Prices.tsx`).
- **Editing** (`v3/Editor.tsx`, used by the invoice page and the case page): edit anything until sent: who pays, NHS/Private, qty, price (typed prices need a reason), add a service, add an extra or a typed one-off charge with its own VAT, discount (£ or %, with a reason, shared across lines), VAT per line (0/5/20%) or on every line, and a note to the practice. Totals show subtotal, discount, net, VAT and total. A sent invoice is locked.
- **Case page Billing tab, V2** (`v3/CaseTab.tsx`, branched from `CaseBillingTab.tsx`; V1 keeps its own tab): the first time a case is opened, its invoice is created in the V3 sandbox (`ensureCaseInvoice`: account made if new, services mapped to items, unmapped ones raise a question). Draft/ready → the full editor plus Invoice now / Ready, send later / Open in Billing; sent → locked lines, Credit note, Void and reissue.
- **Credit notes** (`v3/Credit.tsx`): from a sent invoice: some lines (with qty), the whole invoice, or an amount; reason and note; the credit comes off the invoice, stays as credit on the account, or is refunded. Numbered CN-####, never more than what's left to credit, shown on the invoice, the account, the Credit notes tab and statements, posted to Xero. **Void and reissue** only while nothing is paid or credited; the void keeps its number and the copy opens as a draft.
- **Statements** (`v3/Statements.tsx`): for the whole account or one dentist; month end (a closed month) or month to date; prepare one with a live preview (opening, invoices, payments, credit notes, closing, ageing), save as a draft or send; **Month-end statements** runs every account at once (per dentist where the account says so; accounts with no statement email stay as drafts). Every statement is kept, on the Statements tab and on the account, to open, re-send or download.
- **Prices** (`v3/Prices.tsx`): the **main price list** for the whole lab (private, NHS, VAT, scanner order types, extras), plus optional **account price lists** holding only the prices that differ, made blank, as % off the main list, or as a copy; shared by several accounts; rename, delete, add or remove accounts. The account page shows its prices against the main list and can give it its own.
- **Billing emails** (account page): several addresses per account, each ticked for invoices & credit notes, statements, or both.
- **Ship prompt** (`v3/ShipPrompt.tsx`): Send now · Send later · No invoice (with a reason); open questions answered inline and Send now waits for them; several cases get one prompt (Send all, Review each, Send later); month-end accounts get a notice. Settings › When a case ships (`v3/Settings.tsx`): what happens, what shows in the prompt, invoice on, staged cases.
- **Allocation** (`v3/Allocate.tsx`): reference first, then exact balance or set, else oldest first; left over part-pays the next invoice or stays as credit; untick a disputed invoice; one batch payment in Xero; awkward cases listed.
- **Insights** (`v3/Insights.tsx`): **Lab growth** first (last 12 months vs the 12 before, last 3 months vs a year ago, month to date vs last month at the same point, active accounts, cases a month, 12-month chart against last year, by department, biggest movers), then who to call, practice by month or by service, dentist possible reasons, add a note with a 2-week reminder.
- **Case page fixes**: `case-workflow/CaseDeliveryDates.tsx` no longer finds its own injected date field (that looped forever); switching version on a case page reloads it (`portalVersion.ts`), since the page's grafted helpers fight if swapped live.
- **Round 3** (Dec 2026):
  - **To do in detail** (`v3/bits.tsx` `todo()`, `v3/Home.tsx` `TodoList`): every row opens (Details) to list exactly what's behind it (invoices, accounts, amounts, late fees that sending would add) with a link to each; bulk actions (Send all, Chase, Charge late fees) only run from a confirm button inside that list. New rows: scans from accounts over their overdue limit, and late payment charges due.
  - **Business details and the invoice** (`v3/Doc.tsx`, Settings › Your business): legal name, full address, phone, email, website, the person to contact, company number, VAT, DAMAS and MHRA numbers, and BACS details (bank, account name, sort code, account number, IBAN, BIC). Invoices, credit notes and statements share one letterhead, bill-to block, "Pay by bank transfer" box with the reference, terms and a registered-office footer with the custom-made device statement.
  - **Late payment** (Settings › Late payment, `lateFees`, `chargeLateFees` in `v3/store.ts`): Late Payment of Commercial Debts (Interest) Act 1998: interest at base rate + 8% a year, per day, on invoices unpaid past N days (default 30), plus the fixed sum per invoice (£40 / £70 / £100). Automatic (added to the account's next invoice when it's sent; the editor warns before) or by hand (Charge now on the account, or from To do).
  - **Overdue limits** (Settings › Overdue limits, account settings, the account's Dentists table): a practice limit and a dentist limit (lab defaults, overridable per account and per dentist). A scan from an account or dentist over its limit is flagged the moment it arrives: on the case's Billing tab, the invoice, and To do.
  - **Accounts by dentist**: the account page lists its dentists (cases, invoiced, owed, overdue, last case, limit); click one (`?dentist=`) to see invoices, numbers and statements for that dentist only. The account header has **New invoice** (a blank invoice for the account or a dentist, not tied to a case), **Statement**, **Credit note** (`AccountCreditModal`: on account, for the practice or one dentist, kept as credit or refunded) and Record payment.
  - **Case-driven billing** (`v3/CaseTab.tsx`): the case page's Billing tab carries the whole flow: the overdue flag, lines priced from the account's list, NHS or private **per line**, add service, add charge, discount, VAT per line or all, typed prices, **Preview** (the invoice as the practice gets it), **Mark shipped** (the ship prompt opens on the case and stays there) or Invoice now. The walkthrough and ship prompt are mounted app-wide (`LabPrescriptionInboxApp.tsx`) so they work on case pages.
  - **Insights trends** (`v3/Trends.tsx`): a period picker (Month to date · Last 2 months · Last quarter · Last year) on the lab, practice and dentist pages, with three KPIs (work invoiced, cases, remake rate) against the period before, the months behind them, and what changed most (accounts, dentists or services). **Possible reasons** lists all eight signals for every dentist (remakes, late delivery, price change, money, scanner, missing information, turnaround, what they send): whether it applies, how it's worked out, and an example from their cases.
  - **Scenarios** (`v3/scenarios.ts`): 1 Turn on invoicing (now mentions DAMAS, MHRA and BACS), **2 Scan to invoice, from the case** (CASE-DN-3002, Dr. Webb at Smile Genius Manchester: flagged on arrival, per-line NHS, urgent charge, discount and VAT, preview, Mark shipped, late fees added on Send now, the full tax invoice), 3 Why has this clinic dropped (starts with the period picker; eight signals), 4 £1,000 arrives (Details first), **5 Month end and money owed** (To do details, Hilltop by dentist, late payment charges, a credit note on the account, Dr Lee's statement).
- **Round 4** (Dec 2026):
  - **If they still don't pay** (`lateFees`, `chargeLate`, `passDays` in `v3/store.ts`; `v3/Late.tsx`): interest runs on the original invoice from the day it became late until it's paid, simple and per day, on the balance each day (part payments cut it from the day they land). Each charge covers the days since the last one (`lateCharged.to`), so no day is charged twice. The fixed sum is once per invoice. Late payment lines and late payment invoices never earn interest or a fixed sum (no interest on interest); unpaid, they're overdue, chased and count towards the limit. Paid in full: interest stops that day, and the days not yet charged up to then are charged once. Every charge is logged on the invoice (`lateLog`) and shown as **Late payment on this invoice**. Pause per account (`lateOff`). The account's Late payment section shows the interest period, fixed sum (or "charged"), what's been charged before, the late payment invoices sent and the rules; **Demo: a month passes** moves the account's dates back 31 days.
  - **Insights › Practices / Dentists** (`v3/Directory.tsx`): switch Whole lab · Practices · Dentists at the top of Insights (`?view=`). A sortable, searchable table for the chosen period: work invoiced, change, cases (the period before in brackets), remake rate, status, overdue (practices), last 12 months. Click through to the practice or dentist page.
  - **Due date under the issued date**: on the invoice (Issued / Due), in the Invoices and account lists (Issued · due, red when overdue) and on the case tab.
  - **Scenario 6, They still don't pay** (Smile Genius Manchester): charge late fees, the late payment invoice, a month passes unpaid, the second charge (new days only, no second fixed sum), INV-2352's history, the rules and pausing.
- **Demo mode**: What's new shows an **Invoicing: see it in six scenarios** card (`v3/WhatsNewScenarios.tsx`) with Simulate scenario 1–6 → `/growth/billing?scenario=N`, which resets the sandbox for that scenario and starts the guided walkthrough (`v3/scenarios.ts`, `v3/Walkthrough.tsx`): highlighted area (`data-tour`), caption with what to say, Next / Back / Reset, and the takeaway at the end. Clicking the real buttons moves it on too. 1 Turn on invoicing · 2 Scan to invoice (£173 → £198, INV-2418) · 3 Riverside dropped (Dr Patel, implant crowns 12 → 2) · 4 £1,000 from Hilltop (9 paid then 8 paid + INV-2366 part-paid £174.50; £2,340 → £1,340).
- **Demo limits**: the ship prompt opens from the case page's Billing tab, the Billing case page and Invoices › Draft (not yet from the calendar); Xero, email and Revolut are simulated; trends and reasons use generated demo history; the Bank of England base rate is a setting, not fetched.

## Billing V1: the simpler design (`lab-billing/v1/`), shown in V1
The same billing data and rules, rebuilt around three jobs (get the bill out, get paid, know who's slipping). **It replaced V0's Billing** (`v1/version.ts`) and is what V1 shows; V2 shows the V3 scenario plan above; V0's screens (below) stay in the folder because V1 reuses parts of them, but are no longer shown.

- **Four places** (`v1/BillingV1.tsx`): Home · Invoices · Practices · Settings. Old V0 addresses still land in the right place (`accounts/:id` → the practice, `insights`/`statements` → Practices, `catalog` → Settings › Prices, `pricing` → promotions).
- **Find (⌘K or "/")** (`v1/Find.tsx`): about 40 "how do I…" tasks in the lab's own words, each showing the path as well as going there, plus practices, dentists and invoices.
- **Home** (`v1/HomeV1.tsx`): three numbers; the month in three steps (invoice monthly practices → send statements, done only when every practice invoiced that month has one → payments in); one Needs you list, most money first, each item a sentence and a button; a "How do I…" strip.
- **Invoices** (`v1/InvoicesV1.tsx`, `v1/InvoiceV1.tsx`): chips (Waiting for you · Unpaid · Overdue · Paid · All), plain statuses, tick to Approve & send / Send a copy / Mark paid / Archive; Show archived. Monthly practices show as a banner opening "Ready to invoice" (V0's `ToInvoice`). **Fix this invoice** asks what's wrong: price or line → `voidAndReissue` (same date and prices); wrong practice → `voidAndReissue(to)`; money back → `creditNote`; they paid → `markPaid`.
- **Practices** (`v1/PracticesV1.tsx`): accounts + insights. **New from scans** first: `ensurePracticeAccount` now marks auto-created practices `fromScan`; until `confirmedAt` their invoices carry a "new practice" flag (`NEW_PRACTICE_FLAG`) and wait; `confirmPractice` (billing email, per case or monthly, terms) clears it and sends them. Seed: Riverside Dental Care (Dr. Okafor). Then Worth a call, filters, Dentists view, Download menu (list, billing by practice and dentist with NHS / private, reports). **Practice page:** Send statement (`sendStatementFor`, last three months, preview), Send invoices (`sendInvoices`, any address), Add a note; tabs Overview · Invoices & statements · Dentists · Prices · Setup. **Dentist page:** send their invoices; their statement if they pay directly, otherwise the practice's.
- **Account-based pricing** (`v1/PricesTab.tsx`): their own prices from a % off everything (`setAccountDiscount`), a copy of another practice's, or a few typed prices (`setAccountPrice`); back to standard with `usePriceList(id, null)`.
- **Settings** (`v1/SettingsV1.tsx`): The basics = three questions (books, how most practices pay with a confirm before changing all, terms) + VAT; Prices (practices with their own + V0's Catalog); More options with one sentence each (approval, accountant drafts, layout, invoice on, warranty remakes, statement of manufacture, statement day, promotions with two quick starts + V0's Pricing, limits, Monday email, thresholds).
- **Demo panel** (`v1/DemoPanel.tsx`, bottom left): view as accountant, a scan from a new practice, Xero / bank events, reset. Seed version 18.

## Billing: lab invoicing (`lab-billing/`), Requirements v2 (V0)
A **Billing** sidebar item at `/growth/billing`, updated to "Lab Invoicing — Requirements v2" (22 Nov). Invoices follow Shipped; after the first 30 days flag-free invoices send themselves, so a normal month costs one extra click (Send statements). Super Admin / Admin only; unknown users are blocked; a "View as accountant" switch shows the read-only accountant login (Invoices and Statements only, Print only).

- **Tabs:** Home · Invoices · Statements & reports · Insights · Accounts · Catalog · (Promotions & tiers, only when switched on) · Settings. `/growth/billing/reports` now opens Insights › Reports.
- **Home:** one **Needs you** list, empty on a normal day: invoices waiting (bulk approve), sync and payment problems (`issues`: edited or voided in the accounting tool, a post that failed 3 times, an expired connection, an unmatched bank payment), things to check (nudges; flags already on a waiting invoice aren't repeated) and holds. "This month": Invoice month, Send statements, Payments.
- **Invoices** (`screens/Invoices.tsx`): To invoice · Waiting · Sent · Paid · Archived.
  - **To invoice:** shipped, unbilled cases of month-end accounts (`invoiceMode: 'month-end'`), plus cases held back or voided in the tool, per account with a running total; untick to leave a case out. **Invoice month** makes one invoice per account (`createMonthInvoice`, `invoice.cases[]`, lines prefixed with the case).
  - **Sent:** overdue in red; **Mark paid** in bulk when no accounting tool. **Paid:** Archive. **Export** to CSV on every tab.
- **Invoice page:** Credit (credit notes have their own `CN-0001` series, `nextCredit`), **Edit** (void and reissue at the original prices and issue date, `keepIssuedAt`; change a line, then approve), **Re-issue to…** another account (the cases move with it), Mark paid / Demo paid in Xero, Resend, Archive. Edits made in Xero show in place with Accept Xero's / Re-push ours.
- **Statements & reports** (`screens/Statements.tsx`): month picker; preview and send; practice statements subtotal by dentist (`statement.byDentist`); billing by practice with each dentist underneath; owed vs paid per account; per-dentist NHS / private split (exportable). Every statement and invoice prints its payment reference (`statementRef`, the invoice number).
- **Insights** (`labInsights.ts`, `screens/Insights.tsx`): health per practice and dentist from its own history (New: first case in 60 days; Growing / Slowing: last 30 days ±25% of its own 3-month average; Gone quiet: no case for more than twice the usual gap and at least 21 days), Slow payer (average days to pay more than 15 past terms, or anything 30+ days overdue). Overview (month to date vs the same days last month, Who to call ranked by money at risk with Call / Email / Add note, concentration), Practices (+ a practice page with 12 months and each dentist), Dentists, Products (mix, change, realised vs list) and Reports (Unbilled work, Given away, Remakes, Cash forecast). Monday email with money and relationship halves.
- **Accounts:** per account: invoicing per case or once a month, payment terms (`termsDays`), billing email (invoices only) and reception email + status updates (kept apart), notes; plus who pays, price list, currency, statement of manufacture, staged billing; the limit card only when credit limits are on.
- **Settings:** post to the tool as approved or as drafts; simple or detailed invoice layout; **Off until you need them** (promotions & tiers, credit limits); **Connections**: one accounting tool (Xero, QuickBooks Online, Sage, FreeAgent) or, only with no tool, one bank (Revolut / Wise) with payment matching (reference → known payer + exact amount → ask once and remember the payer); Get paid links listed as later. Demo buttons simulate tool events and bank payments.
- **Logic changes from the review questions:** remake, NHS-or-private-unclear and scanner order types are checked on every new case (`detectOnArrival`); unusual price also compares with the catalog for accounts with no history; terms per account; old-system payments count on their real dates in statements; promotions, tiers and limits respect their switches.
- **Engine:** `engine.ts` (pricing, lines, flags, limits, statements, month-end helpers), `ops.ts` (create, approve, pay, holds, sync, month invoices), `insights.ts` (nudges, reports), `labInsights.ts` (Insights), `billingStore.ts` (actions, reconciliation, bank matching; localStorage `salesFeedbacks.billing.v1`).
- **Demo data** (`seed.ts`, v17): live 90 days, five months of history; London Central bills monthly (three shipped cases in To invoice; past months as month invoices); Dublin in EUR on 45-day terms; one invoice edited in Xero waiting in Needs you; Birmingham 2 on hold and Glasgow slowing as slow payers; Leeds and Cardiff slowing. **Reset demo** reseeds everything.
- **Simulated:** Xero / QuickBooks / Sage / FreeAgent, change notices, bank connections and payments, emails, exchange rates (fixed demo rates).

## CAD integration: exocad & 3Shape (`cad-integration/`)
From the "CAD Integration (exocad & 3Shape)" spec. Every digital case becomes a CAD order with its details and scans, and is tracked through design, dentist approval (through Design Studio) and manufacture. It's only in Growth Team Feedback.

- **Design board** (`/growth/design`, a new **Design** sidebar item after Cases): status columns, cards with patient, teeth, due date, technician or partner and CAD, and attention flags. Drag onto a technician to assign; drag along Ready → Manufacturing → Finishing → Dispatched (Dispatched starts the invoice in Billing). The columns the connector or dentist set aren't drop targets, but every card has a "Set status" override. The offline-connector banner sits above it, and there are demo buttons for Simulate 24h and Reset demo.
- **CAD design tab on the case** (`?sf=cad`, via `OrderPanelTab`):
  - the order sheet from the mapping, Open in CAD, scans and a scan-pack ZIP with standard names
  - edge cases: queued, waiting for scans, 3Shape inbox link, duplicate order (which to keep), unmapped indication (pick it and save it as a rule), call the dentist, cancelled
  - **Bring in the design** (manual for now): paste the exocad webview / 3Shape Communicate link, or upload files, then confirm what was designed. Differences go to Billing (`applyDesignToBilling` → `designOverride` on the billing case, a `design-diff` flag on the draft).
  - **Send for approval**: creates a Design Studio review link (`shareDesign`); `syncCad` reads the dentist's decision back (approved → Ready to manufacture; changes → In design with the comments in the CAD order notes; a third round flags a call). Reminders at the set hours, then a lab alert.
- **Partners** (`/growth/design/partners`) and the public **partner page** (`/partner/:token`, no login): download the pack, upload the design or confirm dispatch, late alerts, remind, reassign.
- **Settings → CAD & design:** the ten settings, the indication and material mapping table (catalog item → CAD indication and material for each CAD), connectors with health checks, and a guided connector setup.
- **Engine:** `engine.ts` (order mapping, which CAD, approval rules, design diff), `cadStore.ts` (state in localStorage `salesFeedbacks.cad.v1`, actions, `syncCad`, `cad-` bell events), `seed.ts` (both CADs, one connector offline, about 14 orders across the statuses and edge cases, two partners).

## Lab-branded order form, conformity statement and case label (`lab-documents/`)

From the "Lab-branded order form & patient statement" spec (11 Nov 2026), as revised on review.

- **Settings › Order form** (`?tab=order-form`, `&group=branding|statement|label` opens a group), with a live preview of the order form for any case:
  - **Branding:** logo (PNG/SVG, 2 MB), MHRA and DAMAS numbers (optional), and field emphasis, which is on by default. The lab's name, address and phone come from Lab info (Settings › DSO Info, mirrored in `docsStore.ts` `LAB_INFO`; it has no email field yet).
  - **Conformity statement:** off until switched on. When on, it prints at the bottom of every order form. There's one generic short statement for every product, with separate UK and EU cards: what each regime asks for, the wording (editable, with reset), and for the EU the manufacturing sites and the EU authorised representative. EU and "UK and EU" can't be chosen until those are filled in.
  - **Full statement** (`FullStatement.tsx`): one page for any product. The lab's details are filled in, with lines for patient, prescriber, device, features, requirements not met, medicinal or tissue content, materials, warnings and a wet-ink signature, plus the 10-year documentation note. Its own last section in settings: preview, download or print it blank.
  - **Signature:** the signatory's name and optional job title, shown as a typed signature in a handwriting font, or as a blank line to sign in ink. No image upload.
  - **Case label:** optional and off by default; a delivery label: dentist, practice and full address (demo addresses in `engine.ts`) first, then patient and product, the lab and its logo (greyscale) as sender, case ID as a small reference, "custom-made device" and Powered by Smile Genius; stock 62 × 100 or 102 × 152 mm. Paper size (A4 or US Letter) is under Branding.
  - **Rules:** checked on save. Only owners and admins can edit, with a "view as a technician" demo switch.
- **Why the statement can be short:** the law sets what it must say, not how long it is. With the order form above it (patient, prescriber and practice, device, teeth, materials, instructions), the sheet carries every required item. It ends with "a full statement is available from the lab on request". This is not legal advice; Graham to review.
- **Order form** (`bulk-actions/printForms.tsx` `SgOrderFormPrint`):
  - **Top band:** our mark, or the lab's logo and details with "Powered by Smile Genius" in the footer.
  - **Case details:** highlighted fields.
  - **Statement and sign-off:** at the bottom, when switched on.
- **Where to print:**
  - **Print preview:** `/growth/order-form/:caseId`, with a case search to switch to any case; `?view=label` shows the label.
  - **On a case:** the order form panel's own Print button prints this form (`lab-documents/CaseOrderPrint.tsx` intercepts it inside Growth only). With case labels on, "Print case label" sits in the bottom-right of the order form.
  - **Bulk Actions → Print:** prints the same page.
- **Samples A to F** (`/growth/order-form/samples?config=A&case=…`): each set-up on any case, using a made-up lab ("Northgate Dental Lab").
- **Powered by Smile Genius** (`printForms.tsx` `PoweredBy`): the full wordmark at a readable size on the order form, label, full statement, invoices, LabLink and the partner page.
- **Prototype limits:** downloads are HTML (print them to PDF), and practice addresses are demo values.

## What's new (change log)
A sidebar item above Settings, shown only inside Growth Team Feedback (`/growth/updates`). It lists every feature and change in high-level buckets (Cases & intake, Billing, Design & CAD, Design, Settings & notifications, Navigation), tagged **New** or **Changes the original design**.

- **Notes:** each update has a short note you can edit (pencil) or restore, saved in this browser.
- **Examples:** each update has buttons that open an example inside the portal (for example a case with `?sf=design` or `?sf=files` opens that case-page item), or the public page in a new tab.
- **Add update:** add your own entries (title, area, type, note, optional example page) as the work grows. The built-in entries live in `growth-portal/updatesStore.ts`.
- **Sidebar item:** attached at runtime above the Settings button (`growth-portal/WhatsNewNavItem.tsx`), with a badge for updates you haven't opened yet.

## Notification recipients
Under Settings → Notifications, the **Prescription Email Inbox** and **Website Intake Form** categories each have a **Notified by default** list. **Add people** picks team members from User Management, which turns the bell and email on for them; ✕ turns both off. Everyone can still adjust their own switches. Website requests start with the lab admin only.

## Known limitations
- **CAD integration is simulated:**
  - **No vendor access yet:** the connector (install, CAD detection, order creation, reading "in design", health) is a mock until exocad and 3Shape partner access is agreed.
  - **Designs come back by hand:** a share link or uploaded files. Screenshots aren't captured automatically.
  - **Approval comments:** the dentist approves on the existing Design Studio review page, which has no voice notes, so comments are text and pinned captures.
  - **Lab statuses stay in the CAD store:** Manufacturing, Finishing and Dispatched on the board don't change the case's status in the case list (that lives in `src/`).
  - **Scan files:** the scans in the scan pack are placeholders for files that live on the scanner portal; real uploaded files are included.
- **Billing is simulated:**
  - **Xero / QuickBooks:** the connection is mocked. Payments arrive with the "Payment arrives in Xero" buttons, and no email or PDF file is produced (Print gives the browser's PDF).
  - **Practice side:** nothing yet. The practice's invoice view and the on-hold banner are a follow-up.
  - **Data:** billing history cases aren't in the case list. The lab address on documents is a placeholder, and statement days and the Monday email don't run on a schedule.
- **Settings sidebar:** `SettingsPage`'s tab list is internal to it, so `LabSettingsWithInbox` draws the same sidebar markup with one extra tab. Existing tabs render the real `SettingsPage`. `sandbox.css` hides that page's own header and sidebar, which depends on its root markup.
- **Notifications category:** it's appended under the real `NotificationPreferences`, because that catalogue is internal. The page's search box doesn't filter it.
- **In-App notifications:** the preferences are stored but nothing appears in the header bell. `Layout`'s popover reads a fixed mock list.
- **Source email pane:** QuickCreate's left pane still shows its built-in prescription mock. The real photo is in the photo dock and viewer, which sit over the unchanged QuickCreate screen.
- **Inbox bar placement:** `CasesPage` has no slot for page actions, so the inbox controls sit in a notice bar above it.
- **Clinic and dentist:** QuickCreate in lab mode doesn't pre-select them from a draft. This affects the portal's existing lab email drafts too.
- **No real email:** sending and receiving are simulated, and nothing leaves the browser.
- **Mirrored team list:** it copies Settings → User Management's mock team, because `mockMembers` isn't exported.
- **Not reachable from the main app:** the main app on port 5173 has no link to this sandbox. Wiring it in would need a route in `src/app/App.tsx` and a Tailwind content glob, which were declined to keep isolation.
- **Design Studio, 3D:** the 3D view is a procedural dental arch drawn by a small canvas renderer, because the user ruled out new dependencies. It isn't the provider's real mesh. It's flat-shaded, and sub-millimetre design changes are exaggerated so V1 and V2 look visibly different.
- **Design Studio, live embedding:** this never happens. Even "embeddable" providers show the preview, because the demo URLs aren't real. Non-embeddable providers show the "open in a new tab" note with Upload or paste a screenshot.
- **Design Studio, portal integration:**
  - CaseDetailPage can't take a new tab without editing it, so the Studio is its own page in the sandbox lab shell.
  - CasesPage can't show a Demo chip on its rows, so the chips sit on the Design Studio bar.
  - ScanViewer isn't exported, so its chrome is copied.
  - EmptyState only has two fixed types, so its markup is copied.
- **Design Studio, bell:** the popover always lists the lab's scanner reminders first, so the review notifications appear under them.
- **Design Studio, lint:** `npm run lint` can't run in this repo, because there's no ESLint config. The folder is checked with `tsc -p "SALES Feedbacks"` and the sandbox Vite build.
- **Design review on the case page:** `CaseDetailPage`'s per-service menu is internal, so the item is attached at runtime (`design-studio/studio/CaseDesignReviewSlot.tsx` + `sandbox.css`).
  - It finds the menu by its Details / Invoice / Shipping buttons, and depends on that markup. If it can't find the menu, a floating Design Studio card appears instead.
  - The review is case-level, so a multi-service case shows the same panel under each service.
- **Case status for real cases:** sharing a design on a non-demo case doesn't change its status in the Cases list. Writing it into the created-cases store would duplicate the row. The demo cases still sync.
- **Uploaded files are stored per browser.** They live in this browser's IndexedDB, so they don't follow the link to another device. The viewer says "file unavailable on this device" when that happens.
- **Uploaded meshes are flat-shaded** and decimated to about 8k faces, for the canvas renderer.
- **LabLink is simulated in the browser:** a real build needs a server for submissions and matching, resumable uploads for multi-GB CBCT, virus scanning, UK data hosting, retention rules and audit logs. Dentist notifications ("we've matched your files") are simulated too.
- **Upload and intake files stay in this browser:** like design files, they're in IndexedDB, so the clinic's tab and the lab's tab must be the same browser profile. DICOM is stored and listed, not viewed.
- **The intake form reads the Prescription Builder in the same tab:** edits in Prescription Builder live in memory, so a form opened in a new tab uses the default fields.
- **Embedding:** the snippet works on any site that allows iframes, but the prototype's URL is localhost.
- **Attachments card overlay:** it depends on CaseDetailPage's "Attachment files / Scans" markup. The case's own files are still the portal's placeholders (scan-1.stl…) and can't be opened; LabLink files open in the real previews.
- **Website drafts reuse the email-draft screen:** a website request is saved like an email draft (status Draft, source Email), so it follows the portal's draft rules unchanged. It shows "Need Attention", nothing goes into production until the lab confirms it in QuickCreate, and confirming removes the draft. The existing screens also label it with the "AI" chip and an "enriched using AI" banner, and QuickCreate shows its built-in prescription mock, which can't be changed without editing `src/`. The **From your website** panel has the real details, including the "Sender not verified" check (GDC register link). The sender's name is kept exactly as typed.
- **Growth cases are saved continuously:** while `/growth` is open, its cases are saved to the Growth store every time the list changes. A page reload therefore restores exactly what's there, and never brings back a draft that was already confirmed.
- **Generated example scans** are simple lathed tooth shapes laid out as an arch: placeholders for real intra-oral scans.
- **Bulk selection is read from the page:** the ticked rows in the Cases table view (table view only). Draft checkboxes are added to the table's empty checkbox cells. Seeded drafts turned into cases are hidden only inside `/growth`.
- **The scanner order form** is built from the case's scanner details, not the scanner's own PDF.
- **The clinic is picked in QuickCreate only when exactly one clinic matches the practice name,** because the portal's clinic list uses names like "Smile Genius Belfast 1".
- **Forwarded-email reading is simple pattern matching,** standing in for the real AI step.
