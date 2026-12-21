import type { LabState, Payer } from './model';
import type { Audience, Sim, SimStep, Variant } from './simTypes';
import { url } from './kit';
import {
  accountCredit, addMoneyIn, allocate, assignPayer, assignStep, chargeLate, confirmStep, getLab, monthEndRun, newInvoice, playNext,
  putOnStop, sendInvoice, statementToDate, switchInvoicing, updatePractice,
} from './store';

// ── V1 simulations, in two sections ──────────────────────────────────────────
// Client demos tell one story each on the real screens, for calls with labs.
// Team training walks the development team through how each rule is built:
// every step carries `logic` (the rule, what it reads, what it gives, where it
// lives in the code). Each variation starts the sandbox at a real point in the
// simulated January (script events), so the numbers are the spec's numbers.

// ── helpers ──────────────────────────────────────────────────────────────────
const inv = (s: LabState, n: string) => s.invoices.find(i => i.number === n);
const invUrl = (n: string) => (s: LabState) => { const i = inv(s, n); return i ? url.invoice(i.id) : url.invoices(); };
const hasInv = (n: string) => (s: LabState) => !!inv(s, n);
const hasSt = (n: string) => (s: LabState) => s.statements.some(x => x.number === n);
const play = (id: string, label: string): SimStep['act'] => ({ label, run: () => { playNext(id); } });
const pid = (s: LabState, name: string) => s.practices.find(p => p.name === name)?.id ?? '';
const money = (s: LabState, payer: string) => s.moneyIn.find(m => m.payer === payer);
const moneyUrl = (payer: string) => (s: LabState) => { const m = money(s, payer); return m ? url.allocate(m.id) : url.money; };
const allocated = (payer: string) => (s: LabState) => money(s, payer)?.status === 'allocated';
const allocAct = (payer: string, label: string, leftover: 'part' | 'credit' = 'part'): SimStep['act'] => ({ label, run: () => { const m = money(getLab(), payer); if (m) allocate(m.id, [], leftover); } });
const PARKSIDE: Payer = { type: 'practice', id: 'pr-parkside' };
const COLE: Payer = { type: 'dentist', id: 'dn-cole' };

const clockStep = (eventTitle: string, act: SimStep['act'], done: SimStep['done'], logic?: SimStep['logic']): SimStep => ({
  title: 'Move the day on', target: 'lab-clock', path: url.home, act, done, logic,
  body: `The sandbox clock plays the month. Next: ${eventTitle}. Press "Play next event", or use "Do it for me".`,
});
/** Client demos keep the plain-words rule; the code notes are for team training only. */
const client = (v: Variant): Variant => ({ ...v, steps: v.steps.map(({ logic, ...st }) => (logic ? { ...st, logic: { rule: logic.rule } } : st)) });

// ── shared step sets ─────────────────────────────────────────────────────────

const allocationSteps = (payer: string, opts: { label: string; rule: string; code: string; result: string; leftover?: 'part' | 'credit' }): SimStep[] => [
  { title: 'Money in from the bank feed', target: 'money-list', path: url.money,
    body: `Xero's bank feed brings each bank line in every few minutes. Here: ${payer}. The list shows who it's from, the reference and which rule will match it.`,
    logic: { rule: 'Bank lines arrive as payments waiting to be allocated. The payer is identified first, then the invoices it pays.', inputs: 'Xero (or Revolut) bank line: amount, payer text, reference.', output: 'A MoneyIn row with status "to-allocate"; To do shows "N payments to allocate".', code: 'store.bankFeed(rows) → M.addMoneyIn · engine.identifyPayer(l, payerText, ref)' } },
  { title: 'Open it: the rule in one sentence', target: 'alloc-rule', path: moneyUrl(payer),
    body: `${opts.rule} Every open invoice is ticked as one it may pay, and the "This pays" column shows where the money actually goes. Untick any you want to leave out, such as a disputed one.`,
    logic: { rule: 'Rules, in order: 1 invoice numbers in the reference · 2 exact whole balance · 3 exact single invoice · 4 practice name, dentist name or account number · 5 oldest first. The first rule that fits decides the order the money is spread in; ticks only say what may be paid.', inputs: 'The payment, the payer\'s open invoices (and any opening balance), what the person unticked.', output: `{ rows, left, rule } · here: ${opts.label}`, code: opts.code } },
  { title: 'Confirm', target: 'alloc-confirm', path: moneyUrl(payer),
    body: opts.leftover === 'credit' ? 'Anything left over is kept as account credit and offered on the next ship prompt.' : 'Anything left over part-pays the next invoice, or can be kept as credit.',
    act: allocAct(payer, 'Allocate it', opts.leftover), done: allocated(payer),
    logic: { rule: 'Confirming marks each invoice Paid or Part-paid and posts ONE batch payment to Xero for the bank line, so Xero reconciles it in one click. A leftover is never lost: part-pay or account credit.', output: 'Invoice.paid updated; credit for leftovers; a "Batch payment" entry in the Xero log.', code: 'store.allocate(paymentId, excluded, leftover) → M.allocate' } },
  { title: 'The result', target: 'money-list', path: url.money, body: opts.result },
];

const pricingLogic = (text: string): SimStep['logic'] => ({
  rule: text,
  inputs: 'Practice, dentist, product, NHS or private, a typed price if any; the main list, the practice\'s list, the dentist\'s list, a band if assigned.',
  output: '{ unit, why: { text, candidates[] } }. The price is pinned on the line when it is created.',
  code: 'engine.priceFor(l, q) · listsFor · bandFor · store.priceCheck(practiceId, dentistId, productId, kind)',
});

const accountVariant = (key: string, label: string, payer: Payer, practiceId: string, dentistId?: string): Variant => {
  const page = dentistId ? url.dentist(dentistId) : url.customer(practiceId);
  const who = dentistId ? 'Dr Cole' : 'Parkside';
  return {
    key, label, lab: 'northfield', preset: 'a-0208-money',
    differs: dentistId ? 'Dr Cole pays her own bills at Parkside: her own invoices, payments, credit and statement.' : 'The practice account: lines for every dentist who doesn\'t pay their own bills.',
    result: `${who}: a new invoice sent, a payment recorded, £10.00 credit added, and a statement to date.`,
    steps: [
      { title: 'The account', target: 'account-no', path: page, body: `${who}'s balance, overdue, credit and account number. The four money jobs are at the top.` },
      { title: 'New invoice', target: 'new-invoice', path: url.newInvoice(`${payer.type}:${payer.id}`), body: 'For something not on a case: a shade visit, a model, a one-off charge. Lines from the catalog or typed, VAT per line.',
        act: { label: 'Invoice a £40 shade visit', run: () => { const id = newInvoice({ payer, practiceId, dentistId, lines: [{ desc: 'Custom shade visit', qty: 1, price: 40, vat: 'exempt' }] }); if (id) sendInvoice(id); } },
        done: s => s.invoices.some(i => i.lines.some(x => x.desc === 'Custom shade visit') && !!i.number),
        logic: { rule: 'A new invoice is a draft with typed lines, numbered only when sent.', code: 'store.newInvoice → M.newInvoice · sendInvoice' } },
      { title: 'Record a payment', target: 'record-payment', path: page, body: 'A cheque, or a payment that didn\'t come through the bank feed. It allocates by the same rules.',
        act: { label: 'Record £40 by cheque', run: () => { const id = addMoneyIn({ amount: 40, payer: who.toUpperCase(), ref: 'Cheque', via: 'Recorded', to: payer }); if (id) allocate(id); } },
        done: s => s.moneyIn.some(m => m.amount === 40 && m.status === 'allocated') },
      { title: 'Add credit', target: 'add-credit', path: page, body: 'Goodwill or a rebate not tied to one invoice: a credit note on the account, used on the next invoice.',
        act: { label: 'Add £10 goodwill credit', run: () => { accountCredit({ payer, dentistId: dentistId ?? null, lines: [{ desc: 'Goodwill', qty: 1, price: 10, vat: 'exempt' }], reason: 'Goodwill', apply: 'credit' }); } },
        done: s => s.creditNotes.some(c => c.reason === 'Goodwill') },
      { title: 'Statement to date', target: 'statement-to-date', path: page, body: 'Any time, for the account or one dentist. It doesn\'t close the month.',
        act: { label: 'Make a statement to date', run: () => { statementToDate(payer, null); } }, done: s => s.statements.some(x => x.kind === 'month-to-date') },
    ],
  };
};

// ── Client demos ─────────────────────────────────────────────────────────────

const CLIENT: Omit<Sim, 'audience' | 'n'>[] = [
  {
    key: 'first-setup', title: 'Set up invoicing for the first time', for: 'Labs already on Smile Genius, at launch',
    shows: 'An existing lab confirms what the portal already knows: products, customers and who pays, prices at main, group, practice and dentist level, Xero, billing rules, then go live.',
    takeaway: 'Setup is checking, not typing. Nothing switches on until you press the switch.',
    variants: [
      { key: 'full', label: 'The whole setup, in order', differs: 'Northfield on 15 Dec: about an hour, almost all confirming.', lab: 'northfield', preset: 'before-setup',
        result: 'Invoicing on from Mon 4 Jan 2027. Numbering continues at INV-2418; £21,940 owed from before opens January statements.',
        steps: [
          { title: 'The setup checklist', target: 'setup-checklist', path: url.home, body: 'Eight steps. Each opens already filled in from your cases, Xero or a starter template.', say: "You're not starting from a blank page." },
          { title: '1. Products: your global catalog', target: 'setup-step-1', path: url.setup(1), body: '38 order types from your scanners, grouped into 29 products. iTero "Crown, zirconia" and Medit "Zirconia crown" become one product. Your LabTrack price list matched 27 by name.', act: { label: 'Confirm step 1', run: () => confirmStep(1) }, done: s => !!s.setup.done[1] },
          { title: '2. Access levels', target: 'setup-step-2', path: url.setup(2), body: 'Who sees prices and money: Admin, Accounts, Full view (prices off unless switched on). Departments come later with production.', act: { label: 'Confirm step 2', run: () => confirmStep(2) }, done: s => !!s.setup.done[2] },
          { title: '3. Customers and who pays', target: 'setup-step-3', path: url.setup(3), body: '46 practices, 112 dentists. Merge duplicate dentists, confirm the Rodericks group (12 practices), tick Dr Cole as paying her own bills at Parkside.', act: { label: 'Confirm step 3', run: () => confirmStep(3) }, done: s => !!s.setup.done[3] },
          { title: '4. Your business', target: 'setup-step-4', path: url.setup(4), body: 'VAT number, BACS details, 30-day terms, INV- prefix, DAMAS and MHRA numbers, and account numbers carried over from LabTrack.', act: { label: 'Confirm step 4', run: () => confirmStep(4) }, done: s => !!s.setup.done[4] },
          { title: '5. Accounting: connect Xero', target: 'setup-step-5', path: url.setup(5), body: 'Xero brings 58 contacts (41 match automatically), the last invoice number INV-2417 and £21,940 owed from before go-live.', act: { label: 'Connect and confirm', run: () => confirmStep(5) }, done: s => !!s.setup.done[5] },
          { title: '6. Prices at every level', target: 'setup-step-6', path: url.setup(6), body: 'Main list from step 1, then: Rodericks estate (10% off, implant crown £315) applied to all 12 Rodericks practices; Parkside\'s own prices; Dr Patel 15% off everywhere. Run the price check on your biggest accounts.', act: { label: 'Confirm step 6', run: () => confirmStep(6) }, done: s => !!s.setup.done[6] },
          { title: '7. Billing rules', target: 'setup-step-7', path: url.setup(7), body: 'Dentures bill at the end; aligner plans with Bill now; Northgate on a month-end invoice; Riverside statements per dentist; Dr Webb\'s limit £600; late payment automatic.', act: { label: 'Confirm step 7', run: () => confirmStep(7) }, done: s => !!s.setup.done[7] },
          { title: '8. Go live', target: 'switch-invoicing', path: url.setup(8), body: '"If you\'d been live in December: 412 invoices, £58,300, 9 needing a decision." Pick the start date. Cases shipped before it stay with LabTrack.', act: { label: 'Confirm and switch invoicing on', run: () => { confirmStep(8); switchInvoicing('2027-01-04'); } }, done: s => s.setup.invoicing.on },
        ] },
      { key: 'catalog-levels', label: 'Prices: global, group, practice, dentist', differs: 'The four places a price can come from, and the price check that proves them.', lab: 'northfield', preset: 'live',
        result: 'Dr Patel\'s implant crown at Rodericks Leeds: £294.53 (his 15%), beating Rodericks estate £315.00 and main £346.50.',
        steps: [
          { title: 'Global: the main list', target: 'list-main', path: url.catalog('lists'), body: 'Every product has a main price, plus an NHS price where it has one. Only the main list must cover everything.' },
          { title: 'Group and practice lists', target: 'price-lists', path: url.catalog('lists'), body: 'Rodericks estate is one practice list applied to 12 practices: change it once, all 12 follow. Parkside has its own fixed prices.' },
          { title: 'Dentist list', target: 'price-lists', path: url.catalog('lists'), body: 'Dr Patel\'s 15% off follows him to every practice he works at.' },
          { title: 'Prove it: price check', target: 'price-check', path: url.customer('pr-rod-leeds', 'prices'), body: 'Pick Dr Patel and Implant crown: every candidate, the winner and why. Lowest wins.', say: 'No more guessing which deal applies.' },
        ] },
      { key: 'bands', label: 'Price bands and automatic add-ons', differs: 'Bands like Bosham\'s Private Premium, and a printed model added to every scan guide case.', lab: 'northfield', preset: 'live',
        result: 'Harrogate is priced from Private Premium (main +15%) even where main is cheaper; a scan guide case gets the £35 printed model automatically.',
        steps: [
          { title: 'A band', target: 'band', path: url.catalog('lists'), body: 'A list marked as a band replaces the main list for whoever is assigned to it, even when main is cheaper. A dentist\'s own list still wins when lower.' },
          { title: 'Who is on the band', target: 'band', path: url.customer('pr-harrogate', 'prices'), body: 'Harrogate Smile Studio is on Private Premium. The price check shows main as "replaced by band".' },
          { title: 'Automatic add-ons', target: 'auto-addon', path: url.product('guide'), body: 'A product can carry add-ons that join every case using it, such as a printed model on scan cases. The lab can remove one on a case before it is billed.' },
        ] },
      { key: 'accounting', label: 'Xero, £0 invoices and account numbers', differs: 'What Xero brings at connect and what goes back to it.', lab: 'northfield', preset: 'live',
        result: 'Xero connected: contacts matched, numbering from INV-2418, £21,940 opening balances, lock date 31 Dec.',
        steps: [
          { title: 'Accounting settings', target: 'xero', path: url.settings('accounting'), body: 'Contacts, last invoice number and balances come from Xero. Invoices, credit notes, voids and batch payments go to it.' },
          { title: '£0 invoices', target: 'zero-xero', path: url.settings('accounting'), body: 'A remake or goodwill invoice at £0 stays in Smile Genius and on the statement, but is not posted to Xero (a lab can change this).' },
          { title: 'Account numbers', target: 'account-no', path: url.customer('pr-parkside'), body: 'Each practice and self-paying dentist keeps its account number from the old system. It prints on every invoice and statement so payments quote it.' },
        ] },
      { key: 'parallel', label: 'Start with chosen accounts only', differs: 'A parallel run: only the accounts you pick get invoices from Smile Genius.', lab: 'northfield', preset: 'before-setup',
        result: 'Invoicing on for Parkside and Riverside only; every other shipment is "Billed elsewhere".',
        steps: [
          { title: 'Finish the steps', target: 'setup-checklist', path: url.setup(), body: 'All eight steps confirmed.', act: { label: 'Confirm all steps', run: () => { for (let n = 1; n <= 8; n++) if (!getLab().setup.done[n]) confirmStep(n); } }, done: s => [1, 3, 4, 5, 6, 7].every(n => s.setup.done[n]) },
          { title: 'Go live for chosen accounts', target: 'switch-invoicing', path: url.setup(8), body: 'Pick the accounts to run from Smile Genius first. Everything else stays in the old system until you add it.', act: { label: 'Go live for Parkside and Riverside', run: () => switchInvoicing('2027-01-04', ['pr-parkside', 'pr-riverside']) }, done: s => s.setup.invoicing.on },
        ] },
      { key: 'share', label: 'Hand the prices step to Accounts', differs: 'The owner gives steps 6 and 7 to Sarah in accounts.', lab: 'northfield', preset: 'before-setup',
        result: 'Sarah sees steps 6 and 7 in her To do with a link straight to each.',
        steps: [
          { title: 'Assign a step', target: 'setup-step-6', path: url.setup(6), body: 'Any step can be given to someone. They get a link that opens only that step.', act: { label: 'Give steps 6 and 7 to Sarah', run: () => { assignStep(6, 'p-sarah'); assignStep(7, 'p-sarah'); } }, done: s => s.setup.assigned[6] === 'p-sarah' },
          { title: 'In her To do', target: 'todo', path: url.home, body: 'Switch "Viewing as" to Accounts to see it from Sarah\'s side.' },
        ] },
    ],
  },
  {
    key: 'xero-payments', title: 'Track Xero payments and reconcile them', for: 'Accounts, bookkeepers, owners',
    shows: 'Bank lines arrive from Xero\'s bank feed. Each says which rule matched it and which invoices it pays; you check and confirm, and one batch payment goes back to Xero.',
    takeaway: 'Payments match themselves. You only check, untick what\'s disputed, and confirm.',
    variants: [
      { key: 'reference', label: 'Invoice number in the reference', differs: 'Smile Genius Manchester pays £214.64 quoting INV-2420.', lab: 'northfield', preset: 'a-0210-feed',
        result: 'INV-2420 paid; one batch payment to Xero.', steps: allocationSteps('SMILE GENIUS MANCHESTER', { label: 'rule "reference"', rule: 'The reference names INV-2420, so that invoice comes first.', code: 'engine.allocationPlan → rule "reference"', result: 'INV-2420 is Paid. Manchester\'s older overdue INV-2352 is untouched.' }) },
      { key: 'exact', label: 'Exact single invoice', differs: 'Riverside pays £150.00, the exact amount of INV-2423.', lab: 'northfield', preset: 'a-0210-feed',
        result: 'INV-2423 paid.', steps: allocationSteps('RIVERSIDE DENTAL', { label: 'rule "exact"', rule: 'The amount equals one open invoice exactly, so that one is paid.', code: 'engine.allocationPlan → rule "exact"', result: 'INV-2423 (the aligner plan) is Paid.' }) },
      { key: 'account-no', label: 'Account number only', differs: '"RDL PAYMENTS LTD" quotes NF-0020, Riverside\'s account number.', lab: 'northfield', preset: 'a-0210-feed',
        result: 'Identified by account number; it pays Riverside.', steps: allocationSteps('RDL PAYMENTS LTD', { label: 'payer by account number', rule: 'The bank name means nothing, but the reference has Riverside\'s account number NF-0020.', code: 'engine.identifyPayer (account number) → allocationPlan', result: 'The bank name is remembered for Riverside, so next time it matches by name.' }) },
      { key: 'part', label: 'Less than owed: part-paid', differs: 'Northgate pays £1,000.00 against its month-end invoice.', lab: 'northfield', preset: 'a-0210-feed',
        result: 'INV-2427 part-paid; the rest still owed.', steps: allocationSteps('NORTHGATE DENTAL PRACTICE', { label: 'rule "name", oldest first', rule: 'Found by name. No exact match, so oldest first.', code: 'engine.allocationPlan → rule "name"', result: 'INV-2427 is Part-paid. The statement shows the payment and the balance.' }) },
      { key: 'dentist', label: 'A self-paying dentist pays', differs: 'AMY COLE pays £200.00; her invoice is £125.00.', lab: 'northfield', preset: 'a-0210-feed',
        result: 'INV-2419 paid; £75.00 kept as Dr Cole\'s credit, not Parkside\'s.', steps: allocationSteps('AMY COLE', { label: 'payer = dentist, leftover → credit', rule: 'The name matches Dr Cole, who pays her own bills, so it lands on her account, not Parkside\'s.', code: 'engine.identifyPayer → { type: "dentist", id: "dn-cole" }', result: 'Her £75.00 credit is offered on her next ship prompt.', leftover: 'credit' }) },
      { key: 'unmatched', label: 'Nobody matches', differs: '"BACS 0291 TRF" £95.00: no name, no number.', lab: 'northfield', preset: 'a-0210-feed',
        result: 'You choose who paid; it allocates like any other.',
        steps: [
          { title: 'Waiting on To do', target: 'todo', path: url.home, body: 'A line nobody can identify waits on To do as money to allocate by hand. Nothing is guessed.' },
          { title: 'Choose who paid', target: 'unmatched', path: url.money, body: 'Parkside phoned: it\'s theirs. Pick the account, and the usual rules run.', act: { label: 'It was Parkside', run: () => { const m = money(getLab(), 'BACS 0291 TRF'); if (m) { assignPayer(m.id, PARKSIDE); allocate(m.id, [], 'credit'); } } }, done: allocated('BACS 0291 TRF') },
          { title: 'Done', target: 'money-list', path: url.money, body: 'With nothing open on Parkside, the £95.00 becomes account credit, used on their next invoice.' },
        ] },
      { key: 'whole', label: 'Pays the whole balance', differs: '£616.43 from RODERICKS LEEDS on 8 Feb.', lab: 'northfield', preset: 'a-0203-cn',
        result: 'INV-2421, INV-2422 and INV-2425 paid; one batch payment.',
        steps: [clockStep('£616.43 arrives from RODERICKS LEEDS', play('a-0208-money', 'Receive and allocate'), s => s.moneyIn.some(m => m.amount === 616.43)),
          { title: 'Allocation', target: 'money-list', path: url.money, body: 'It equals the whole balance, so every open invoice is ticked and paid.' }] },
      { key: 'not-connected', label: 'No Xero yet: bank CSV', differs: 'Coastline uploads a bank statement CSV: £640 ref "Dec".', lab: 'coastline', preset: 'b-0129-month-end',
        result: '£640.00 allocated to Harbour\'s opening balance.',
        steps: [clockStep('the bank CSV is uploaded', play('b-0205-csv', 'Import the CSV'), s => s.moneyIn.some(m => m.via === 'CSV')),
          { title: 'Opening balance as a row', target: 'money-list', path: url.money, body: 'Without Xero, the opening balance can be paid like an invoice. Payments are kept for the accountant\'s export.' }] },
    ],
  },
  {
    key: 'account-tasks', title: 'Statements, new invoices, payments and credit', for: 'Accounts',
    shows: 'The everyday account jobs, for a practice or for a dentist who pays their own bills: raise a new invoice, record a payment, add credit, send a statement.',
    takeaway: 'Every money job starts from the account, practice or dentist alike.',
    variants: [
      accountVariant('practice', 'For a practice (Parkside)', PARKSIDE, 'pr-parkside'),
      accountVariant('dentist', 'For a self-paying dentist (Dr Cole)', COLE, 'pr-parkside', 'dn-cole'),
      { key: 'month-end', label: 'Month-end statements for everyone', differs: 'The run on 29 Jan: month-end invoices first, then 48 statements; January closes.', lab: 'northfield', preset: 'a-0127-ship-denture',
        result: 'INV-2427, then ST-1201 to ST-1248. Riverside gets one per dentist; Dr Cole her own.',
        steps: [
          { title: 'Preview before sending', target: 'statements-run', path: url.statements, body: 'Every account with its closing balance, overdue, and anything needing a decision.' },
          { title: 'Prepare and send', target: 'month-end-send', path: url.statements, body: 'Month-end invoices go first so they appear on the statements. Then every statement is numbered and emailed.', act: { label: 'Run month end and send', run: () => { monthEndRun('2027-01', true); } }, done: hasSt('ST-1248') },
          { title: 'A statement', target: 'statement-doc', path: `${url.statements}?view=ST-1207`, body: 'Opening, every invoice with its case and patient, payments, credits, running balance, ageing and BACS details.' },
        ] },
    ],
  },
  {
    key: 'right-price', title: 'The right price on arrival', for: 'Sales demos, owners',
    shows: 'Every line is priced as the case arrives. "Why?" shows the working; the price check shows every list that was checked.',
    takeaway: 'Lowest price wins, and "Why?" always shows the working.',
    variants: [
      { key: 'group', label: 'Group list vs dentist discount', differs: 'Dr Patel at Rodericks Leeds: implant crown.', lab: 'northfield', preset: 'a-0104-patel', result: '£294.53: Dr Patel 15% off main beats Rodericks estate £315.00.',
        steps: [
          { title: 'Price check', target: 'price-check', path: url.customer('pr-rod-leeds', 'prices'), body: 'Pick Dr Patel, Implant crown, Private.' },
          { title: 'Why? on the draft', target: 'case-billing', path: url.case('c-patel-imp'), body: 'The same reasoning sits on the line. Admin and Accounts see it; it\'s never printed.' },
        ] },
      { key: 'fixed', label: 'Practice fixed price', differs: 'Parkside: night guard £80.00.', lab: 'northfield', preset: 'a-0105-parkside', result: '£80.00 from Parkside, beating Dr Patel\'s £80.75.',
        steps: [{ title: 'Fixed beats percent', target: 'price-check', path: url.customer('pr-parkside', 'prices'), body: 'Parkside\'s £80.00 is lower than Dr Patel\'s 15% (£80.75), so it wins.' }] },
      { key: 'self-pay', label: 'Dentist pays their own bills', differs: 'Dr Cole at Parkside.', lab: 'northfield', preset: 'a-0105-parkside', result: '£125.00 invoiced to Dr Cole.',
        steps: [
          { title: 'Who pays', target: 'who-pays', path: url.customer('pr-parkside', 'dentists'), body: 'Each dentist-at-practice link says who pays. Practice prices still apply to Dr Cole unless switched off.' },
          { title: 'On the draft', target: 'case-billing', path: url.case('c-park-cole'), body: 'Payer Dr Cole; Parkside\'s £125.00.' },
        ] },
      { key: 'band', label: 'Price band', differs: 'Harrogate is on Private Premium (main +15%).', lab: 'northfield', preset: 'live', result: 'Priced from the band, even where main is cheaper.',
        steps: [{ title: 'Band replaces main', target: 'price-check', path: url.customer('pr-harrogate', 'prices'), body: 'Pick a product: the band replaces main, even though main is cheaper.' }] },
      { key: 'coastline', label: 'New lab, no VAT', differs: 'Coastline: Dr Shah\'s £70 reline beats Harbour\'s 10% off.', lab: 'coastline', preset: 'b-0112-bookin', result: 'Soft reline £70.00.',
        steps: [{ title: 'Price check', target: 'price-check', path: url.customer('pr-harbour', 'prices'), body: 'Dr Shah\'s fixed £70.00 beats Harbour\'s £76.50.' }] },
    ],
  },
  {
    key: 'ship', title: 'Ship and invoice', for: 'Dispatch, accounts',
    shows: 'Invoices happen when the case leaves: one prompt shows what ships, what stays, what was added automatically, then Send now, Send later or No invoice.',
    takeaway: 'No separate billing job: shipping is invoicing.',
    variants: [
      { key: 'two-payers', label: 'Two payers, postage once', differs: 'Two Parkside cases ship together; Dr Cole pays her own.', lab: 'northfield', preset: 'a-0106-webb',
        result: 'INV-2418 Parkside £87.80 (postage once) and INV-2419 Dr Cole £125.00.',
        steps: [
          { title: 'Drafts waiting to ship', target: 'drafts-list', path: url.invoices('drafts'), body: 'Every case has a draft from the moment it arrives. Both Parkside cases are ready.' },
          clockStep('both Parkside cases ship', play('a-0107-ship-parkside', 'Ship both and send now'), hasInv('INV-2418')),
          { title: 'The invoice', target: 'invoice-doc', path: invUrl('INV-2418'), body: 'Account number, issued and due dates, a line per product with case and patient.' },
        ] },
      { key: 'part-late', label: 'Part-shipped, late fees', differs: 'Webb crown ships, denture stays; Manchester is overdue.', lab: 'northfield', preset: 'a-0107-ship-parkside',
        result: 'INV-2420 £214.64 including £1.84 interest and the £40.00 fixed sum.',
        steps: [
          { title: 'The draft', target: 'case-billing', path: url.case('c-webb'), body: 'The denture is Stage 1 of 3, not ready. Only the crown ships.' },
          clockStep('the Webb crown ships', play('a-0108-ship-webb', 'Ship the crown and send now'), hasInv('INV-2420')),
          { title: 'Late payment added', target: 'invoice-doc', path: invUrl('INV-2420'), body: 'Interest on the overdue INV-2352 and the fixed sum, added automatically.' },
        ] },
      { key: 'bill-now', label: 'Bill now (aligner plan)', differs: 'Dr Lee approves on WhatsApp.', lab: 'northfield', preset: 'a-0113-ship-implant', result: 'INV-2423 £150.00.',
        steps: [{ title: 'Bill now', target: 'bill-now', path: url.case('c-lee'), body: 'Bill just the plan line; the aligner batch stays on the draft.' }, clockStep('Sarah bills the plan', play('a-0114-bill-plan', 'Bill the plan now'), hasInv('INV-2423'))] },
      { key: 'month-end-acct', label: 'Month-end account', differs: 'Northgate collects; lines join one invoice at month end.', lab: 'northfield', preset: 'a-0105-parkside', result: '"Added to January\'s month-end invoice".',
        steps: [clockStep('Northgate collects three cases', play('a-0105-northgate', 'Collect the Northgate cases'), s => s.cases.some(c => c.practiceId === 'pr-northgate')),
          { title: 'Waiting for month end', target: 'drafts-list', path: url.invoices('drafts'), body: 'No send choices at ship. Everything joins one invoice on the last working day.' }] },
      { key: 'no-prices', label: 'Someone who can\'t see prices', differs: 'Full view without prices.', lab: 'northfield', preset: 'a-0106-webb', viewer: { role: 'full', seesPrices: false },
        result: 'No Billing, no £; their shipments wait in Ready to send.',
        steps: [{ title: 'Billing is not theirs', target: 'no-access', path: url.invoices(), body: 'Without prices, Helen doesn\'t see Billing. When she ships, the invoice waits in Ready to send for Accounts.' }] },
    ],
  },
  {
    key: 'fix', title: 'Fix a mistake', for: 'Accounts',
    shows: 'Void and reissue when nothing is paid; a credit note when it is; remakes priced by fault.',
    takeaway: 'Each correction has one obvious button, and the statement follows.',
    variants: [
      { key: 'void', label: 'Void and reissue', differs: 'INV-2420 unpaid, wrong payer.', lab: 'northfield', preset: 'a-0108-ship-webb', result: 'INV-2420 void; the copy goes out with the next number.',
        steps: [{ title: 'Void and reissue', target: 'void-reissue', path: invUrl('INV-2420'), body: 'Only when nothing has been paid or credited. The old number stays on file as void.' }] },
      { key: 'credit', label: 'Credit note after month end', differs: 'Night guard should have been £75.', lab: 'northfield', preset: 'a-0129-month-end', result: 'CN-0040 £5.00 dated 29 Jan; ST-1249 replaces ST-1207.',
        steps: [{ title: 'Credit note', target: 'credit-note', path: invUrl('INV-2418'), body: 'Lines or an amount, a reason, and where the money goes.' }, clockStep('the credit note is raised', play('a-0203-cn', 'Raise CN-0040 and regenerate'), s => s.creditNotes.some(c => c.number === 'CN-0040'))] },
      { key: 'remake', label: 'Remake, shared fault', differs: 'Contacts too light; shared fault bills 50%.', lab: 'northfield', preset: 'a-0120-parkside-pays', result: '£119.00 × 50% = £59.50.',
        steps: [clockStep('the crown comes back', play('a-0121-remake', 'Create the remake'), s => s.cases.some(c => c.lines.some(l => !!l.remakeOf))), { title: 'Remake on the draft', target: 'case-billing', path: url.case('c-patel-zc'), body: 'Lab 0%, shared 50%, practice 100%. Linked back to the original.' }] },
    ],
  },
  {
    key: 'credit-control', title: 'Credit control', for: 'Owners, accounts',
    shows: 'Overdue accounts are flagged on the next case, held for confirmation, held automatically or put on stop; late payment is calculated in plain words.',
    takeaway: 'The lab keeps working while the right person decides about money.',
    variants: [
      { key: 'flag', label: 'Flag (default)', differs: 'Dr Webb owes £675 against a £600 limit.', lab: 'northfield', preset: 'a-0106-webb', result: 'Red bar for Admin and Accounts only.',
        steps: [{ title: 'The flag', target: 'case-flag', path: url.case('c-webb'), body: 'Admin and Accounts see the amount with a fix button. Technicians never see that a practice is overdue.' }, { title: 'Limit settings', target: 'customer-limit', path: url.customer('pr-manchester', 'settings'), body: 'Limit, what it counts, and what happens: flag, confirm, hold automatically, or nothing.' }] },
      { key: 'confirm', label: 'Confirm before accepting', differs: 'Manchester set to confirm.', lab: 'northfield', preset: 'a-0105-northgate', result: '"Waiting for accounts to confirm".',
        steps: [{ title: 'Switch to confirm', target: 'customer-limit', path: url.customer('pr-manchester', 'settings'), body: 'Over-limit cases wait until Accounts says yes.', act: { label: 'Set Manchester to confirm', run: () => updatePractice('pr-manchester', { overLimit: 'confirm' }) }, done: s => s.practices.find(p => p.id === 'pr-manchester')?.overLimit === 'confirm' },
          clockStep('Dr Webb\'s case arrives', play('a-0106-webb', 'Receive the Webb case'), s => s.cases.some(c => c.id === 'c-webb')),
          { title: 'Waiting to confirm', target: 'case-flag', path: url.case('c-webb'), body: 'Accounts confirms or declines here or from To do.' }] },
      { key: 'hold', label: 'Hold automatically', differs: 'Barnsley owes £4,230 against £2,500; new cases go On Hold (Lab).', lab: 'northfield', preset: 'live', result: 'Held quietly (the practice isn\'t told) until Accounts releases it or the balance drops.',
        steps: [{ title: 'Automatic hold', target: 'customer-limit', path: s => url.customer(pid(s, 'Barnsley Smile Studio'), 'settings'), body: 'With "hold automatically", new cases go On Hold (Lab) until Accounts releases them, or a payment brings the account under its limit.' }] },
      { key: 'stop', label: 'On stop', differs: 'Manchester put on stop.', lab: 'northfield', preset: 'a-0105-northgate', result: 'Every new case needs confirmation; reason shown.',
        steps: [{ title: 'Put on stop', target: 'on-stop', path: url.customer('pr-manchester', 'settings'), body: 'A reason is required.', act: { label: 'Put Manchester on stop', run: () => putOnStop('pr-manchester', 'Over 60 days, no reply to reminders') }, done: s => !!s.practices.find(p => p.id === 'pr-manchester')?.onStop }] },
      { key: 'late', label: 'Late payment', differs: 'INV-2352 overdue: interest by the day plus £40 once.', lab: 'northfield', preset: 'a-0107-ship-parkside', result: 'Late charges added or charged now.',
        steps: [{ title: 'Late payment', target: 'late-fees', path: url.customer('pr-manchester'), body: 'Which invoice, how many days, the rate and the fixed sum, in plain words.', act: { label: 'Charge now', run: () => { chargeLate('pr-manchester'); } } }] },
    ],
  },
  {
    key: 'insights', title: 'Insights: who to call, and why', for: 'Owners, sales, account managers',
    shows: 'A year of work by lab, practice, dentist and product: who is growing, slowing or gone quiet, the likely reasons, and the release-1 reports.',
    takeaway: 'Narrow "a practice is down" to "one dentist stopped, and here\'s why" in three clicks.',
    variants: [
      { key: 'call', label: 'Who to call this week', differs: 'Riverside is down because Dr Bose has gone quiet.', lab: 'northfield', preset: 'a-0129-month-end', result: 'Riverside → Dr Bose gone quiet since November.',
        steps: [
          { title: 'Who to call', target: 'insights-call', path: url.insights(), body: 'Accounts that moved, with the reason and what\'s at risk.' },
          { title: 'Into the practice', target: 'dentists', path: url.insightsPractice('pr-riverside'), body: 'Riverside\'s dentists: Dr Lee steady, Dr Bose gone quiet.' },
          { title: 'Possible reasons', target: 'reasons', path: url.insightsDentist('dn-bose'), body: 'Only signals that are true: last case, usual rhythm, remakes, price changes.' },
        ] },
      { key: 'reports', label: 'Reports', differs: 'The release-1 client and money reports.', lab: 'northfield', preset: 'a-0129-month-end', result: 'Aged debt, product mix and biggest clients, each exportable.',
        steps: [
          { title: 'Aged debt', target: 'report-aged', path: url.report('aged'), body: 'Current, 1–30, 31–60 and 60+ days per account.' },
          { title: 'Product mix', target: 'report-mix', path: url.report('mix'), body: 'Units and income by product and discipline.' },
          { title: 'Export', target: 'export-csv', path: url.report('biggest'), body: 'Every report exports to CSV.' },
        ] },
    ],
  },
  {
    key: 'who-sees', title: 'Who sees what', for: 'Owners worried about prices',
    shows: 'The same lab seen as each access level: Billing is only for the people who handle money.',
    takeaway: 'People see their work; prices go only to those you choose.',
    variants: (['admin', 'accounts', 'full', 'assigned'] as const).map(role => ({
      key: role, label: { admin: 'Admin', full: 'Full view', assigned: 'Bench technician', accounts: 'Accounts' }[role],
      differs: { admin: 'Everything, including setup.', full: 'No prices, no Billing.', assigned: 'No Billing.', accounts: 'All of Billing; no setup outside it.' }[role],
      lab: 'northfield' as const, preset: 'a-0111-riverside', viewer: { role, seesPrices: role === 'admin' || role === 'accounts' },
      result: { admin: 'Full Billing and Set up.', full: 'Billing explained as not theirs.', assigned: 'Billing explained as not theirs.', accounts: 'Billing, prices shown.' }[role],
      steps: [{ title: 'Viewing as', target: 'viewing-as', path: url.home, body: 'Switch who you are viewing as. The menu shows only what this person can open.' },
        { title: 'Their view', target: role === 'admin' || role === 'accounts' ? 'todo' : 'no-access', path: url.home, body: role === 'admin' || role === 'accounts' ? 'To do shows only the lines this person can act on.' : 'Billing is for Admin and Accounts (and Full view with Sees prices, for ship prompts).' }],
    })),
  },
];

// ── Team training: how the logic works ───────────────────────────────────────

const pricingVariants: [string, string, string, string, string][] = [
  ['ex1', 'Dentist beats shared list', 'pr-rod-leeds', 'Dr Patel at Rodericks Leeds, zirconia crown: £119.00 (main £140, estate £126, Dr Patel £119).', 'Collect one price from each list that applies; lowest wins. On a tie the most specific list names it: dentist, then practice, then main.'],
  ['ex2', 'Practice fixed beats dentist %', 'pr-parkside', 'Dr Patel at Parkside, night guard: £80.00 (Parkside £80, Dr Patel £80.75).', 'Inside one list a fixed price beats that list\'s own % off. Across lists, lowest wins.'],
  ['ex3', 'Dentist % beats group fixed', 'pr-rod-leeds', 'Implant crown: £294.53 (estate fixed £315, Dr Patel 15% of £346.50).', 'Unit prices round to the penny, half up, before quantity.'],
  ['ex4', 'Not discountable', 'pr-rod-leeds', 'Straumann abutment: £120.00, percentages skipped.', 'A product marked not discountable only takes fixed prices; % off skips it.'],
  ['ex6', 'NHS line', 'pr-manchester', 'Dr Webb, acrylic partial NHS: £260.00.', 'An NHS line takes the product\'s NHS price and stops. Lists never change NHS prices.'],
  ['ex7', 'Self-paying dentist', 'pr-parkside', 'Dr Cole at Parkside, zirconia crown: £125.00 to Dr Cole.', 'By default the practice\'s list still applies to a self-paying dentist; it can be turned off for the lab or one dentist.'],
  ['band', 'Band replaces main', 'pr-harrogate', 'Harrogate on Private Premium: priced from the band although main is cheaper.', 'A band replaces the main candidate, even when dearer. A dentist\'s own list still wins when lower than the band.'],
];

const allocationVariants: [string, string, string, string][] = [
  ['reference', 'Rule 1: invoice number', 'SMILE GENIUS MANCHESTER', 'Reference "INV-2420".'],
  ['exact', 'Rule 3: exact single invoice', 'RIVERSIDE DENTAL', '£150.00 = INV-2423.'],
  ['account', 'Rule 4: account number', 'RDL PAYMENTS LTD', 'Reference "NF-0020 FEB".'],
  ['name', 'Rules 4 + 5: name, oldest first', 'NORTHGATE DENTAL PRACTICE', '£1,000.00 against the month-end invoice.'],
  ['dentist', 'Payer is a dentist', 'AMY COLE', 'Dr Cole pays her own bills.'],
];

const TEAM: Omit<Sim, 'audience' | 'n'>[] = [
  {
    key: 't-model', title: 'The model in one picture', for: 'New developers: start here',
    shows: 'The service line is both the unit of work and the unit of billing. Setup feeds cases, cases feed money, never the other way.',
    takeaway: 'Pin on creation · one home per fact · unknowns become questions.',
    variants: [{ key: 'tour', label: 'From case to cash', differs: 'One case, from arrival to paid, through the objects that hold it.', lab: 'northfield', preset: 'a-0104-patel', result: 'You can name where every fact lives.',
      steps: [
        { title: 'A case and its lines', target: 'case-billing', path: url.case('c-patel-imp'), body: 'Dr Patel\'s case has two lines: implant crown and abutment. Each line points at one product.', logic: { rule: 'A line pins its product version, route version and price when it is created. Later catalog changes affect new lines only, unless someone chooses "Also update open drafts".', inputs: 'Case { practiceId, dentistId, lines[] } · Line { productId, unit, why, payer, status }', output: 'One draft per case per payer.', code: 'model.ts Case, Line · engine M.arrive' } },
        { title: 'Who pays', target: 'who-pays', path: url.customer('pr-parkside', 'dentists'), body: 'Who pays lives on the dentist-at-practice link, nowhere else.', logic: { rule: 'payerFor(practice, dentist) reads the link: practice (default), dentist, or group head office.', code: 'engine.payerFor · model.Link' } },
        { title: 'Prices live in lists', target: 'price-lists', path: url.catalog('lists'), body: 'Main, practice and dentist lists, plus bands. Screens read them; they never keep a copy.', logic: { rule: 'One home per fact: prices in price lists, steps in routes, who pays on the link, status on the line.', code: 'model.PriceList · engine.listsFor' } },
        { title: 'Money documents', target: 'invoices-tabs', path: url.invoices(), body: 'Invoices, credit notes, statements and payments are made from lines and never edited once sent.', logic: { rule: 'Sent means fixed. A mistake is corrected with a new document: void and reissue, credit note, regenerated statement.', code: 'model.Invoice, CreditNote, Statement, MoneyIn' } },
        { title: 'Questions, not guesses', target: 'todo', path: url.home, body: 'An unmapped order type, NHS or private unclear, more units designed than ordered: each becomes a question on the case.', logic: { rule: 'Questions block Send now only. Production keeps moving.', code: 'model.Question · ShipPrompt disables Send now while a shipping line has an open question' } },
      ] }],
  },
  {
    key: 't-pricing', title: 'The pricing engine, rule by rule', for: 'Developers working on prices',
    shows: 'The spec\'s worked examples plus bands, one per variation. The price check shows candidates and the winner.',
    takeaway: 'Typed → NHS → lowest of main (or band) / practice / dentist → quantity → remake % → discount.',
    variants: pricingVariants.map(([key, label, practiceId, differs, rule]) => ({
      key, label, differs, lab: 'northfield' as const, preset: 'live', result: differs,
      steps: [
        { title: 'Open the price check', target: 'price-check', path: url.customer(practiceId, 'prices'), body: `${differs} Pick the dentist and product to see every candidate.`, logic: pricingLogic(rule) },
        { title: 'The order of the rules', target: 'price-check', path: url.customer(practiceId, 'prices'), body: 'After the list price: quantity, then the remake adjustment by fault, then any discount typed on the order.', logic: { rule: '1 Typed price? use it, stop (never re-priced; cleared only if the product changes). 2 NHS line with an NHS price? use it, stop. 3 Candidates: main (or band), practice list, dentist list — fixed price, else % off main; not discountable skips %. 4 Lowest wins. 5 × quantity. 6 Remake: lab 0%, shared 50%, practice 100%. 7 Discount on the order.', code: 'engine.priceFor · remakeUnit · invoiceTotals' } },
      ],
    })),
  },
  {
    key: 't-billing-points', title: 'Billing points, stages and rounding', for: 'Developers working on invoicing',
    shows: 'When a line becomes ready to bill (at ship, at each stage, or Bill now) and how stage shares always add up.',
    takeaway: 'Stage shares are percentages; the last stage takes the rounding remainder.',
    variants: [
      { key: 'stages', label: 'Staged denture', differs: 'Coastline NHS denture £210 at 20/30/50: £42, £63, £105.', lab: 'coastline', preset: 'b-0113-seaview', result: 'INV-1001 £117.00: reline £70 + stage 1 £42 + postage £5, no VAT.',
        steps: [
          { title: 'The draft', target: 'case-billing', path: url.case('c-shah'), body: 'Each stage shows Not ready, Ready, or the invoice it went on.', logic: { rule: 'stageAmounts(total, pcts): each stage = total × pct rounded, except the last, which is total − the others. £276.25 at 20/30/50 → £55.25, £82.88, £138.12.', code: 'engine.stageAmounts · shipAmount · stagesOf' } },
          clockStep('visit 1 ships', play('b-0114-ship-visit1', 'Ship visit 1'), hasInv('INV-1001'), { rule: 'Shipping a visit opens the prompt only if that stage is a billing point. A 0% stage ships with no invoice and no postage.', code: 'engine.shipPlan' }),
        ] },
      { key: 'bill-now', label: 'Bill now', differs: 'The plan is billed before anything ships.', lab: 'northfield', preset: 'a-0113-ship-implant', result: 'INV-2423 £150.00; the batch stays on the draft.',
        steps: [{ title: 'Bill now', target: 'bill-now', path: url.case('c-lee'), body: 'Pick the lines; it opens the same prompt as shipping.', logic: { rule: 'Nothing bills on approval or delivery (few clinics use the portal at launch). The lab decides with Bill now.', code: 'store.billNow(caseId, lineIds) → M.billNow' } }, clockStep('the plan is billed', play('a-0114-bill-plan', 'Bill the plan'), hasInv('INV-2423'))] },
      { key: 'part', label: 'Part-shipped: now or hold', differs: 'Webb crown ships, denture stays.', lab: 'northfield', preset: 'a-0107-ship-parkside', result: 'Invoice what ships now (the lab default) → INV-2420.',
        steps: [{ title: 'Staying lines', target: 'case-billing', path: url.case('c-webb'), body: 'Lines still in production stay on the draft, which carries on as the next invoice.', logic: { rule: 'rules.partShipped = "now" | "hold". Hold keeps shipped lines on the draft until the last line ships, then one invoice goes out.', code: 'engine.shipPlan → { invoices, staying, held }' } }, clockStep('the crown ships', play('a-0108-ship-webb', 'Ship the crown'), hasInv('INV-2420'))] },
    ],
  },
  {
    key: 't-one-invoice', title: 'One invoice per case, per shipment, per payer', for: 'Developers working on the ship prompt',
    shows: 'How a shipment splits into invoices, where postage and urgent go, and what is added automatically.',
    takeaway: 'Postage once per shipment per address per day; urgent once per case.',
    variants: [{ key: 'parkside', label: 'Two payers in one box', differs: 'Parkside night guard + Dr Cole\'s crown.', lab: 'northfield', preset: 'a-0106-webb', result: 'INV-2418 £87.80 (with postage) + INV-2419 £125.00 (no postage).',
      steps: [
        { title: 'Two drafts', target: 'drafts-list', path: url.invoices('drafts'), body: 'Lines for different payers sit on different drafts.', logic: { rule: 'Ready lines are grouped by payer. Postage goes on the practice\'s invoice when the practice is a payer, otherwise on the first invoice of the shipment. Two cases to one address on one day share postage unless the account turned that off.', code: 'engine.shipPlan (postage, urgent, late fees, credit)' } },
        clockStep('both ship', play('a-0107-ship-parkside', 'Ship both'), hasInv('INV-2419'), { rule: 'Numbers are given only on send, in order: INV-2418 then INV-2419. Drafts and Ready to send have no number.', code: 'M.ship → M.sendReady (business.next.inv)' }),
        { title: 'Check the totals', target: 'invoice-doc', path: invUrl('INV-2418'), body: '£80.00 + £6.50 postage + £1.30 VAT = £87.80. Prostheses exempt; postage 20%.', logic: { rule: 'VAT per line on the net after discount. A price list can set VAT for every line priced from it (Rodericks: no VAT). Not VAT registered → no VAT anywhere.', code: 'engine.invoiceTotals · vatRate' } },
      ] }],
  },
  {
    key: 't-versions', title: 'Changes don\'t break things', for: 'Developers working on catalog and lists',
    shows: 'Changing a price: forward by default, backward on purpose with a preview.',
    takeaway: 'Pin on creation. "Also update open drafts" is a separate, previewed choice.',
    variants: [{ key: 'preview', label: 'Change a price with drafts open', differs: 'Zirconia crown main price changed while drafts are open.', lab: 'northfield', preset: 'a-0106-webb', result: 'The preview shows how many drafts change and by how much; typed prices are left alone.',
      steps: [{ title: 'Change preview', target: 'product-billing', path: url.product('zc'), body: 'Change the main price: it asks "From when?" and offers "Also update open drafts" with a count and a total.', logic: { rule: 'previewChange(kind, id, patch) counts the drafts that would re-price, the total change, and how many have typed prices (skipped). Nothing changes unless chosen.', code: 'store.previewChange · updateProduct(id, patch, { alsoUpdateDrafts })' } }] }],
  },
  {
    key: 't-corrections', title: 'Which correction to use', for: 'Developers working on documents',
    shows: 'The decision tree: void and reissue, credit note, remake by fault, account credit.',
    takeaway: 'Untouched → void and reissue. Touched → credit note. Our-fault remake → No invoice.',
    variants: [
      { key: 'void', label: 'Untouched invoice', differs: 'INV-2420, nothing paid.', lab: 'northfield', preset: 'a-0108-ship-webb', result: 'The void keeps its number; the reissue gets the next one on send.',
        steps: [{ title: 'Void and reissue', target: 'void-reissue', path: invUrl('INV-2420'), body: 'Offered only while nothing is paid or credited.', logic: { rule: 'voidReissue(inv): the original becomes Void (also in Xero); a copy opens as Ready to send and gets a number on send. Numbers are never reused.', code: 'store.voidReissue → M.voidReissue' } }] },
      { key: 'cn', label: 'Paid invoice', differs: 'INV-2418 already paid.', lab: 'northfield', preset: 'a-0129-month-end', result: 'A credit note; any excess becomes account credit.',
        steps: [{ title: 'Credit note', target: 'credit-note', path: invUrl('INV-2418'), body: 'It can\'t exceed what is left to credit; any excess over what is owed becomes account credit.', logic: { rule: 'creditNote({ invoiceId, lines, reason, apply: invoice | credit | refund, at }). Dating it in a closed month needs the month reopened, up to the Xero lock date.', code: 'store.creditNote → M.creditNote · reopenMonth' } }] },
    ],
  },
  {
    key: 't-statements', title: 'Statements are snapshots', for: 'Developers working on statements',
    shows: 'A statement is built from the documents under it, numbered, and replaced (never edited) when a month is reopened.',
    takeaway: 'Change the document underneath, then regenerate with a new number.',
    variants: [{ key: 'regen', label: 'Reopen and regenerate', differs: 'CN-0040 dated 29 Jan changes Parkside\'s January.', lab: 'northfield', preset: 'a-0129-month-end', result: 'ST-1249 replaces ST-1207.',
      steps: [
        { title: 'Closed months', target: 'reopen-month', path: url.statements, body: 'January is closed after the run.', logic: { rule: 'buildStatement(payer, dentist, from, to) → opening, rows with a running balance, closing, ageing. Targets: per practice, per dentist, self-paying dentists, head offices.', code: 'engine.buildStatement · statementTargets' } },
        clockStep('the correction', play('a-0203-cn', 'Reopen, credit, regenerate'), hasSt('ST-1249'), { rule: 'changedStatements(month) compares each sent statement with a rebuild; only changed ones regenerate. Otherwise: "No changes since ST-…".', code: 'engine.statementSig · M.changedStatements · M.regenerate' }),
        { title: 'The replacement', target: 'statement-doc', path: `${url.statements}?view=ST-1249`, body: '"This replaces ST-1207, sent 29 Jan. Reason: …". The old one is marked Replaced and kept.' },
      ] }],
  },
  {
    key: 't-allocation', title: 'Allocation, rule by rule', for: 'Developers working on payments',
    shows: 'Bank lines from the Xero feed, each hitting a different rule in the order the spec sets.',
    takeaway: 'Invoice no. → whole balance → single invoice → name or account no. → oldest first. Unknown → To do.',
    variants: allocationVariants.map(([key, label, payer, differs]) => ({ key, label, differs, lab: 'northfield' as const, preset: 'a-0210-feed', result: label,
      steps: allocationSteps(payer, { label, rule: differs, code: 'engine.identifyPayer · allocationPlan · RULES', result: 'Check the Xero activity log under Settings › Accounting: one batch payment per allocation.' }) })),
  },
  {
    key: 't-access', title: 'Access and credit control', for: 'Developers working on permissions',
    shows: 'One permissions table decides every screen. Over-limit work: flag, confirm, hold or nothing.',
    takeaway: 'Prices are hidden, not greyed: no £ sign anywhere for people who can\'t see prices.',
    variants: [{ key: 'matrix', label: 'Permissions and limits', differs: 'Switch roles and watch Billing appear and disappear.', lab: 'northfield', preset: 'a-0106-webb', result: 'canSee(viewer, area) gates every screen.',
      steps: [
        { title: 'Viewing as', target: 'viewing-as', path: url.home, body: 'Try Full view, then turn Sees prices on.', logic: { rule: 'canSee(v, area) implements the permissions matrix. Full view + Sees prices gets the ship prompt but not credit, void or allocate. Assigned never sees money.', code: 'engine.canSee · visibleLine' } },
        { title: 'Over the limit', target: 'case-flag', path: url.case('c-webb'), body: '"Dr Webb owes £675 overdue against a £600 limit."', logic: { rule: 'overLimit(practice, dentist): practice first, then dentist; counts overdue (or all unpaid if set). Mode: flag | confirm | hold | none. On stop always needs confirmation.', code: 'engine.overLimit · M.arrive (hold) · M.release' } },
      ] }],
  },
  {
    key: 't-new-lab', title: 'A new lab with nothing connected', for: 'Developers working on onboarding',
    shows: 'Coastline: step 0, no VAT, Not connected, typed opening balances, CSV payments, Xero later.',
    takeaway: 'Not connected is a full mode, not a gap: numbering, CSV and export, then Xero carries on from our numbers.',
    variants: [{ key: 'coastline', label: 'Coastline, start to finish', differs: 'From setup to connecting Xero on 1 Mar.', lab: 'coastline', preset: 'before-setup', result: 'Numbering INV-1001 onwards; ST-1001 opens at £640; Xero connects later.',
      steps: [
        { title: 'Step 0', target: 'setup-step-0', path: url.setup(0), body: 'Connect sources; history cases never bill.', act: { label: 'Confirm step 0', run: () => confirmStep(0) }, done: s => !!s.setup.done[0], logic: { rule: 'Step 0 shows only when the lab has no cases. History imports never create queue items or drafts.', code: 'Setup step 0 · seed buildLab("coastline", "before-setup")' } },
        { title: 'Not VAT registered', target: 'setup-step-4', path: url.setup(4), body: 'No VAT number and no VAT lines on any document.', logic: { rule: 'vatRate() returns 0 when business.vatRegistered is false.', code: 'engine.vatRate' } },
        { title: 'Not connected', target: 'setup-step-5', path: url.setup(5), body: 'Prefix and starting numbers; opening balances typed per practice.', act: { label: 'Confirm step 5', run: () => confirmStep(5) }, done: s => !!s.setup.done[5], logic: { rule: 'Opening balances open practice statements and can be allocated like an invoice.', code: 'engine.openingLeft · seed.openingFor' } },
      ] }],
  },
];

// ── assemble ─────────────────────────────────────────────────────────────────
const number = (list: Omit<Sim, 'audience' | 'n'>[], audience: Audience, from: number): Sim[] =>
  list.map((s, k) => ({ ...s, audience, n: from + k, variants: audience === 'client' ? s.variants.map(client) : s.variants }));

export const SIMS: Sim[] = [...number(CLIENT, 'client', 1), ...number(TEAM, 'team', CLIENT.length + 1)];
export const simByKey = (k: string) => SIMS.find(s => s.key === k);
