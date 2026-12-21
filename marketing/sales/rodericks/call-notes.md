# Rodericks Dental Partners: call notes

People: Dan (Daniel) Mills, procurement · Dave Mantle · Kevin, SFT lab · Trisha O'Grady (O'Grady Growth) on our side.
Source: Granola. Dates are 2026.

## 12 Nov: sync with Dave ([Granola](https://notes.granola.ai/d/not_kxjju8llr4ci4z))

**The group today**
- 475+ labs across the group, and they want fewer.
- Own labs: SFT (Kevin) and Oral Ceramics. They want more work going through them.
- How they'll choose preferred labs:
  - MHRA and DAMAS compliance is the baseline.
  - Then quality, price and on-time delivery.
  - They want TripAdvisor-style lab scoring, applied to their own labs too.
- Control lever: orders placed outside the portal may not get the standard 50% associate pay.
- Data gap: no view of treatment type, on-time delivery, remakes, or lab spend per dentist.
- Stack:
  - PMS: Dentally
  - Accounting: Sage Intacct
  - Scanners: iTero (primary), Medit, Carestream and others

**What we showed**
- Dashboard KPIs.
- The case audit trail, with remakes linked to the original case.
- Preferred labs listed first.
- The standard Rx form and the invoice approval flow.
- 11+ scanner integrations.

**SFT (Kevin)**
- Runs LabTrack and wants to move off it.
- About 50 scans a day, handled by hand.
- WhatsApp on one reception phone is the main channel ("a broken process").
- Wants intake, workflow and invoicing in one system.

## 16 Nov: demo for Dan ([Granola](https://notes.granola.ai/d/not_98kf636c109wdh))

**Scale**
- About 470 labs. Targets: 200, then 150, then 100.
- About **5,000 lab invoices a month**.
- 2 AP staff, with a third starting.
- A dentist pay team across 8 regions.
- Procurement is Dan alone.

**How invoices flow today**
1. Invoices go to a central inbox.
2. **P2D (Paper2Data)** digitises them.
3. The practice manager approves and splits by dentist and NHS/private. The split is at their discretion, with no enforced rules.
4. AP exports at month end.
5. The dentist pay team loads **Carrigan** (deductions: 50% NHS lab, 40% private lab).
6. Carrigan feeds **Cascade** (HR).

Gap: the P2D dropdown doesn't update when a new dentist joins.

**What we showed**
- Invoice ingestion by forwarding email.
- AI extraction of the invoice fields.
- RAG scoring and a rules engine for duplicates, unapproved suppliers and missing contract discounts.
- A configurable approval chain.
- NHS/private captured when the case is created.
- Carrigan pay-period export.
- GL codes mirrored from Sage.

**PO lever**
- An order placed off the platform arrives as an invoice with "no matching PO."
- Dan sees not paying invoices without a PO as the eventual enforcement.

**Dan's data goals**
- Which practices use which labs, for what, at what cost.
- Prove SFT and Oral Ceramics are competitive.

**Trial plan (proposed)**
- 4–5 practices.
- December: accounting setup.
- January: dentist training and clinical go-live.

**Pricing we proposed**
- £40–80 per clinic per month, tiered.
- 40p per invoice for AP automation.
- Labs join free.

## 9 Dec: sync with Dan and Dave ([Granola](https://notes.granola.ai/d/not_nm2n69b4q1pxgj))

**Lab access**
- All Ceramics and SFT visible to everyone, plus each dentist's own labs.
- Central approval before a dentist connects to a new lab.
- We suggested launching without friction first, then adding guardrails (as with Smile Clinic Group).

**Price at point of order (required)**
- Dan's example: the dentist must see "I'm about to commit £40."
- Nice to have: "same service at All Ceramics for £30."
- Labs keep their own price lists up to date.

**POs**
- Rodericks has **no PO system for anything**.
- They are weighing one PO tool for all purchasing (Dan's example was janitorial supplies) against a lab-specific flow.
- We offered to start with lab ordering and invoicing, which are already connected, then scope non-lab POs with them.

**Dan's core pain**
- He needs to be confident that what was ordered, what arrived and what was paid "all match."
- Today that means two systems and a check in Excel.

**Crown Beam**
- Dan's understanding is that labs pay a monthly subscription to be on the portal and dentists use it free.
- Some Rodericks practices already order through Crown Beam without head office knowing.
- Dan called our proposal's price "night and day" and "a bit of a nonstarter."
- Trisha's points:
  - Smile Genius would replace much of what they pay for P2D.
  - She doubts Crown Beam does that.
  - Smile Clinic Group replaced P2D entirely.
  - Colosseum showed big savings once its manual lab-invoice work was examined.

**Next steps**
- Dan shares 6 months of invoice data (the P2D export).
- Vikas takes back three requirements: price at point of order, per-dentist lab visibility, and a supplier health score.
- Order-vs-invoice reconciliation demo in the week of 21 Dec, with Nipun.

## Crown Beam, from crownbeam.com (read 14 Dec)

**What it is**
- Lab-side lab management. The site says it is "deliberately not billing software."
- Labs pay from about €127/month, priced by case volume.
- Practices are invited free by their lab.

**What it covers**
- Scanner inbox.
- Case tracking and due dates.
- Per-location status for DSOs.
- Export to Xero.
- REST API.

**Not on the site**
- Purchase orders.
- Supplier-invoice capture or matching.
- Sage or payroll links.
- Group finance views.
- Non-lab purchasing.
