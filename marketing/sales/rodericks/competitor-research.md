# Crown Beam and P2D: what each covers (read 14 Dec 2026)

Everything here is vendor marketing or what Rodericks said on calls; none of it is independently verified.
Labels: **stated** = written on the page, **implied** = suggested, **not mentioned** = absent from every page read.
Use it as the answer sheet behind `matrix.json` if Dan questions a cell.

## Crown Beam (Crownbeam GmbH): lab-side lab management software
Pages read: crownbeam.com home, /price/, /features/ (integrations, case-tracking-workflow, digital-lab-slip, dental-lab-management, mdr), /solutions/ (dental labs, DSOs and group practices, practice labs, milling centers), /demo/, the German home page, the help centre (orders, product catalog, scanners and integrations, business and subscription, team and users) and the Lab API v2 schema.

| Step | Lab work | Everything else |
|---|---|---|
| Approved labs | Not mentioned. Practices are invited one lab at a time; each site of a group is set up as its own practice. | Not mentioned |
| Price at order | **Stated, optional.** Prices sit in the lab's catalogue and a practice sees them only if the lab ticks "Show prices" for that practice (help centre: understanding-the-product-catalog). | Not mentioned |
| Order | **Stated.** Practices order online through the lab's portal, free of charge. | Not mentioned |
| Purchase order | Not mentioned. A "cost estimate" is a separate quote step: "A cost estimate isn't an order in Crownbeam yet." | Not mentioned |
| Track & receive | **Stated:** status, due dates, conversations, delivery note with QR. Receipt confirmation not mentioned. | Not mentioned |
| Invoice in | Not mentioned. "Crownbeam isn't billing software, and it's not meant to be." | Not mentioned |
| Check & match | Not mentioned | Not mentioned |
| Approve & split | Not mentioned (only user roles, and lab acceptance of a case) | Not mentioned |
| Sync & pay | Case data goes out to the **lab's** billing tools: Xero, isiLab, CRM Dental, Softdent (the last three for Germany/Austria) and an open REST API. Not mentioned: supplier invoices, Sage, payment. | Not mentioned |
| Spend insight | Workload dashboards for the lab; "reports and analytics connect through the open API". | Not mentioned |

Also:
- **Who pays:** the lab, by monthly case volume (from about €127.50/month billed yearly, €150 monthly; unlimited users, no setup fee). Practices pay nothing.
- **The "Zero" in the "Connects to your systems" graphic is Xero.** The arrows run outward from Crown Beam to the lab's billing tools. There is no "zero integration" claim anywhere on the site. Rodericks uses Sage, which is never mentioned.
- **API:** polling (about 120 requests a minute); no webhooks and no invoices endpoint in the schema (only an `is_invoice` file filter). The help centre says it can't create orders; the schema shows some PATCH calls whose bodies I did not read.
- **Groups:** the DSO page is written for a DSO's central in-house lab: one inbox, "status by location at a glance", roles separated by location. No group purchasing, spend or finance views.
- **Partner labs:** "Send to partner" is a lab-to-lab hand-off, and both labs must use Crown Beam.
- **At Rodericks:** Dan said some practices already order via Crown Beam without head office knowing (9 Dec). He called our proposal's price "night and day" next to Crown Beam's.

## P2D = P2D (UK) Ltd, trading as Paper2Data (p2dgroup.com)
Pages read: home, invoice processing, data extraction, approvals workflow, purchase-order systems, PO/GR matching, integration, supplier portal, and the news items for Rodericks, Riverdale, Inspire, Dental Care Group and others.

- Generic AP automation sold across industries; dental groups named as customers. Rodericks renewed in Oct 2025 (220+ practices). No prices published.
- **How Rodericks uses it** (Dan, 16 Nov): invoices are emailed to a central inbox, forwarded to P2D, digitised, routed to the practice manager's queue; the practice manager approves, allocates by dentist and splits NHS/private; AP exports at month end; the dentist-pay team uploads to Carrigan; HR runs on Cascade. About 5,000 lab invoices a month.
- **Stated by P2D:** AI invoice capture ("100% accuracy guarantee"), lab coding and performer validations (Rodericks), approvals workflow, Caragon export (Rodericks), Xero API and CSV exports (other dental customers).
- **Also sold by P2D** but not used by Rodericks (Dan, 9 Dec: "no PO system for anything"): a PO system with requisition and approval, PO/goods-receipt three-way matching, a supplier portal, optional receipting. The grid leaves these empty and the slide says P2D is "shown as Rodericks uses it today". It never says P2D lacks them.
- **Not mentioned:** lab ordering, case tracking, matching of lab invoices to dentist orders, spend or quality analytics beyond supplier-trend anomaly flags, NHS/private splitting logic, syncing the dentist list from a practice-management system. Dan's pain on 16 Nov: the dentist dropdown doesn't update when a new dentist starts.
- Nipun, 16 Nov: P2D "is good, but it doesn't do everything. It's generic software built for generic industries, not for dentistry." Another group saved 140 hours on top of P2D.

## Smile Genius: what is built and what is proposed
Built (12 Nov, 16 Nov and 9 Dec calls): lab ordering and standard Rx; case audit trail with remakes linked; invoice ingestion by forwarded email and AI extraction; rules engine; matching to lab orders and statements; configurable approvals; NHS/private captured at case creation; Sage chart-of-accounts mirror and status back; Carrigan pay-period export; spend and lab dashboards; favourite labs listed first.

Proposed with Rodericks (taken back on 9 Dec, not shipped): central approval of labs and per-dentist lab visibility; price shown at the point of order (including "same service at All Ceramics for £30"); supplier health score; non-lab ordering, POs and receipt for items such as consumables. Lab invoicing and Stripe payments are planned for Q1.

## Sources
- crownbeam.com and help.crownbeam.com/en (articles 18959489, 18959537, 18959468, 17338279, 16658751, 17674459, 16186605, 18959539, 14718434), app.crownbeam.com/api/lab/v2/schema
- p2dgroup.com/clients/(invoice-processing, data-extraction, approvals-workflow, purchase-order-systems, po-gr-matching, integration, supplier-portal) and /p2dnews/rodericks-dental-partners-renew-contract/
- Granola: Rodericks x Smile Genius Sync (12 Nov, 9 Dec), Smile Genius Demo for Rodericks (16 Nov)

## Integrations note (added 14 Dec 2026)
- Smile Genius (stated by Vikas, not re-verified here): scanners iTero, 3Shape, Medit, Dexis, DS Core, Shining 3D, Straumann and more; PMS Carestack, Dentally; accounting Xero, Microsoft, Sage.
- Crown Beam (stated on crownbeam.com): scanners 3Shape, DS-Core, Medit direct, other files via STL/DICOM upload; accounting Xero; PMS/billing links CRM Dental, Softdent, isiLab (Germany/Austria). No UK PMS listed. Slide wording: "No UK PMS listed".
