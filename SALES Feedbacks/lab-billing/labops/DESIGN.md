# V1 · Lab operations (Billing V1)

Source of truth: "Lab operations in the portal: end-to-end build spec" (claude.ai/artifact/TmcfmCVZj384ndwyzrE8qi, rev 109).
V0 is the previous invoicing design (`lab-billing/v3`), kept unchanged. A switch on Billing and in What's new picks V0 or V1
(`labops/version.ts`, localStorage `salesFeedbacks.billingVersion`, default `v1`).

Everything stays inside `SALES Feedbacks/`. Nothing in the live portals changes.

## Who it is for

A rudimentary user. Every screen follows the spec's ease-of-use bar:
- **Confirm, don't configure.** Setup opens filled in.
- **One decision at a time.** At most 7 inputs visible; the rest behind "More options".
- **Always say why.** Every price, flag and automatic value has a "Why?" with the rule.
- **No dead ends.** Every warning carries its fix as a button.
- **Show before you act.** Bulk actions only from an opened list, with a count, a total and a confirm.
- **Safe by default.** Nothing leaves the lab without a click; in-lab actions can be undone for 10 seconds; sent documents are corrected with new documents.
- **Same words everywhere.** One glossary (`labops/words.ts`).

Visual language: the portal's (white cards, `#030213` text, `#717182` secondary, blue `#4D8EF7` → purple `#7C6BFF` gradient for primary). Large, plain labels. Short sentences. No jargon on screen ("Who pays", not "payer").

## Files

| File | What |
| --- | --- |
| `model.ts` | Types (the contract) |
| `engine.ts` | Pure rules: pricing (lowest wins, pence maths), stage split, totals and VAT, postage once per shipment, ship plan, late fees, overdue, allocation plan, statement build, who-sees-what |
| `seed.ts` | The two labs: Northfield (Simulation A) and Coastline (Simulation B), before setup and after |
| `script.ts` | The dated events of both simulations (Sim A: 4 Jan to 8 Feb 2027; Sim B: 11 Jan to 1 Mar 2027). `playTo(lab, eventId)` |
| `store.ts` | `useLabOps()`, actions (below). localStorage `salesFeedbacks.labopsV1` |
| `words.ts` | Glossary and the "Why?" texts |
| `App.tsx` | Billing V1 shell: header (lab, today, viewing as, reset), left sub-nav, routes |
| `screens/*` | One file per area |
| `scenarios.ts`, `Walkthrough.tsx`, `WhatsNew.tsx` | Simulations with variations |

## Routes (all under `/growth/billing` when V1 is on)

| Path | Screen |
| --- | --- |
| `` | Home: setup checklist (until both switches are on), three money numbers (billing roles only), To do |
| `setup`, `setup/:step` | Setup checklist, one step per page (0–8 + the two switches) |
| `cases`, `cases/:id` | Cases list (one row per case, expandable to lines; Book in), case page with tabs Production · Billing · Timeline |
| `my-work` | My queue (lines assigned to me + my departments' unassigned) |
| `catalog`, `catalog/:productId` | Products · Order types · Price lists · Extras |
| `customers`, `customers/:practiceId`, `customers/dentist/:dentistId` | Groups, practices, dentists; customer page tabs Overview · Dentists · Prices · Invoices · Payments · Statements · Notes · Settings |
| `invoices`, `invoices/:id` | Draft · Ready to send · Sent · Paid · Credit notes; invoice page |
| `statements` | Month-end run, closed months, reopen and regenerate |
| `money`, `money/:paymentId` | Money in and allocation |
| `settings` | Team and access, billing rules, your business, accounting (Xero / not connected), activity log |

`?sim=<scenario>&variant=<key>` starts a V1 simulation.

## Store actions (store.ts)

Lab and viewer: `switchLab(id)`, `setViewer(patch)`, `resetLab(id, preset)`, `nextDay()`, `setToday(d)`, `undoLast()`.
Presets: `'before-setup'`, `'live'` (setup done, start of the month), or a script event id (state just after that event).

Setup: `confirmStep(n, patch?)`, `assignStep(n, personId)`, `switchProduction(mode, placements?)`, `switchInvoicing(from, chosenOnly?)`, `hideChecklist()`.

Catalog: `updateProduct(id, patch, opts)`, `previewChange(kind, id, patch)` → `{ drafts, delta, typed }`, `mapOrderType(orderType, productId | 'ask')`, `archiveProduct(id)`.
Price lists: `createList(input)`, `setListPrice(listId, productId, price | null)`, `setListPct(listId, pct)`, `applyList(listId, ids)`, `priceCheck(practiceId, dentistId, productId, kind)` (engine).

Customers: `updatePractice(id, patch)`, `setLink(dentistId, practiceId, patch)`, `mergeDentists(keepId, dropId)`, `setGroup(...)`, `putOnStop(id, reason | null)`, `addNote(...)`.

Cases: `arrive(input)` (scanner case: prices, flags, questions), `bookIn(input)` (paper), `accept(caseId, firstStep?)`, `confirmAccept(caseId)`, `notApproved(caseId)`, `doneNext(lineId)`, `sendToSupplier(lineId, supplierId)`, `markBack(lineId, date)`, `addLine(caseId, productId, qty)`, `removeLine(lineId, chargeFor?)`, `answer(caseId, qid, answer)`, `typePrice(lineId, price, reason)`, `setKind(lineId | caseId, kind)`, `setDiscount(caseId, d)`, `addCharge(caseId, productId | custom)`, `remake(lineId, fault, startStep)`, `cancel(caseId, chargeFor?)`, `markUrgent(caseId)`.

Ship and bill: `shipPlan(caseIds, opts)` (engine, a preview) → per payer: lines shipping (price + why), postage, urgent, late charges, credit offered; lines staying (greyed, reason); questions blocking; month-end note. `ship(caseIds, { choice: 'now' | 'later' | 'none', part: 'now' | 'hold', reason?, useCredit?, dropLate?: reason, photo?, tracking? })` → numbers sent. `billNow(caseId, lineIds)`.

Documents: `sendReady(ids)`, `voidReissue(invId)`, `creditNote(input)`, `accountCredit(input)`, `chargeLate(practiceId)`, `pauseLate(practiceId, off)`.
Money: `addMoneyIn(input)`, `importCsv(rows)`, `allocationPlan(paymentId, excluded, leftover)` (engine), `allocate(paymentId, excluded, leftover)`, `assignPayer(paymentId, payer)`.
Statements: `monthEndRun(month, send)` (sends month-end invoices first, then statements; closes the month), `reopenMonth(month, reason)`, `regenerate(statementId)` (blocked with "No changes since ST-…" when nothing changed), `resendStatement(id)`, `closeMonth(month)`, `statementToDate(payer)`.

## Numbers the build must reproduce

Simulation A (Northfield) and B (Coastline), exactly as in the spec: £119.00 / £80.00 / £294.53 / £120.00 / £357.00 / £260.00 / £125.00 / £59.50 / £107.10 / £100.00; INV-2418 £87.80, INV-2419 £125.00, INV-2420 £214.64, INV-2421 £126.80, INV-2422 £422.33, INV-2423 £150.00, INV-2424 £307.80, INV-2425 £67.30, INV-2426 £267.80, INV-2427 Northgate month end (14 lines, 9 cases); ST-1201…ST-1248, CN-0040 £5.00, ST-1249 replaces ST-1207; £616.43 pays INV-2421, 2422, 2425.
Sim B: denture NHS £210 → £42 / £63 / £105; £276.25 → £55.25 / £82.88 / £138.12; INV-1001 £117.00, INV-1002 £50.00, INV-1003 £68.00, INV-1004 £115.00, INV-1005 £110.00; ST-1001 opening £640, closing £935; £640 allocates to the opening balance.

Manchester's £675 overdue for Dr Webb = INV-2352 £280 (20 days late on 8 Jan → £1.84 + £40) + INV-2356 £395 (disputed: counts as overdue, never charged).

## Highlight targets (data-tour) the simulations use

`v1-switch`, `nav-<area>`, `viewing-as`, `lab-clock`, `setup-checklist`, `setup-step-<n>`, `switch-production`, `switch-invoicing`, `todo`, `todo-<key>`, `money-numbers`,
`cases-list`, `book-in`, `case-lines`, `line-<jobNo>`, `line-why`, `case-billing`, `case-flag`, `question`, `ship-button`, `bill-now`,
`ship-prompt`, `ship-shipping`, `ship-staying`, `ship-auto`, `ship-part`, `ship-choices`, `send-now`,
`catalog-products`, `product-route`, `product-billing`, `order-types`, `price-lists`, `list-<id>`, `change-preview`,
`customers-list`, `customer-dentists`, `who-pays`, `price-check`, `customer-limit`, `on-stop`,
`invoices-tabs`, `invoice-doc`, `void-reissue`, `credit-note`, `statements-run`, `reopen-month`, `regenerate`, `statement-doc`,
`money-list`, `alloc-list`, `alloc-confirm`, `late-fees`, `team-access`, `billing-rules`, `xero`.
