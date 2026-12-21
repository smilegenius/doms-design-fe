import { accountUrl, allocateUrl, base, invoiceUrl } from './bits';
import { today } from '../format';
import type { ScenarioN, V3State } from './store';

// ── The four demo scenarios (What's new › Invoicing › Simulate) ──────────────
// Each step is the real screen with one highlighted area and a caption. Clicking
// the real button instead of Next moves the walkthrough on (`done`).

export interface Step {
  title: string;
  body: string;
  /** What to say on the call. */
  say?: string;
  /** data-tour of the area to highlight. */
  target: string;
  /** Where the step happens; Next and Back go there. */
  path: string | ((s: V3State) => string);
  done?: (s: V3State, path: string) => boolean;
}
export interface Scenario { n: ScenarioN; title: string; startsOn: string; shows: string; takeaway: string; steps: Step[] }

// Scenario 2 runs on a real case in Cases: Dr. Webb's partial denture and crown at Smile Genius Manchester.
const CASE = 'CASE-DN-3002';
const caseUrl = `/growth/cases/${CASE}?sf=billing`;
const theCase = (s: V3State) => s.invoices.find(i => i.caseId === CASE && i.status !== 'void');
const theCaseInvoice = (s: V3State) => { const i = theCase(s); return i ? invoiceUrl(i.id) : `${base}/invoices`; };
const hilltop = accountUrl('acc-hilltop');
const MAN = 'acc-sg-manchester';
const manchester = accountUrl(MAN);
const lateInv = (s: V3State) => s.invoices.find(i => i.late && i.accountId === MAN);
const riverside = `${base}/insights/practice/acc-riverside`;
const patel = `${base}/insights/dentist/${encodeURIComponent('Dr Patel')}?account=acc-riverside`;
const hilltopMoney = allocateUrl('mi-hilltop');

export const SCENARIOS: Record<ScenarioN, Scenario> = {
  1: {
    n: 1, title: 'Turn on invoicing', startsOn: 'What\'s new card', shows: 'Setup for a lab that already has hundreds of cases', takeaway: 'Invoicing in 15 minutes, from data you already have.',
    steps: [
      { title: 'Invoicing is here', target: 'turn-on', path: base, body: 'A lab has used Smile Genius for months and invoices in LabTrack, Evident or by hand. We already know its practices, dentists and services from its cases. Click Turn on invoicing.', say: 'Five steps, about 15 minutes.', done: (_, p) => p.endsWith('/setup') },
      { title: '1. Your business', target: 'setup-business', path: `${base}/setup`, body: 'Logo and address are already filled in from lab settings. Add the VAT number (or tick not VAT registered), bank details, terms and prefix. Then Check and save. Phone, the accounts contact, company number, DAMAS and MHRA numbers and the full BACS details live in Settings › Your business.', say: 'This is what prints on every invoice.', done: s => s.setup.business },
      { title: '2. Accounting', target: 'setup-accounting', path: `${base}/setup`, body: 'Connect Xero and approve. We find 58 customers, the last invoice INV-2417 (so we continue from INV-2418) and £21,940 still owed from before.', say: 'Your numbering and old balances carry on. Nothing gets duplicated.', done: s => s.setup.xero },
      { title: '3. Prices', target: 'setup-prices', path: `${base}/setup`, body: 'Upload the price list: 204 items in 3 departments. Then Services we\'ve seen: the 38 order types in past cases, 31 matched automatically, 7 to confirm.', say: 'We\'ve already matched your incoming scans to your prices.', done: s => s.setup.matched },
      { title: '4. Customers', target: 'setup-customers', path: `${base}/setup`, body: '46 practices and 112 dentists from the cases, 41 matched to Xero. Practices pay by default; tick any dentist who pays their own bills. Missing billing emails are highlighted.', say: 'Your customers come from your cases, not from typing.', done: s => s.setup.customers },
      { title: '5. Go live', target: 'setup-golive', path: `${base}/setup`, body: 'Pick a start date: cases shipped before it stay with the old system. The preview shows last month as it would have looked. Optionally start with chosen accounts only. Go live.', say: 'Here\'s last month, as it would have looked.', done: s => s.live },
      { title: 'Home', target: 'home-numbers', path: base, body: 'The three numbers, already showing what\'s owed from Xero.', say: 'From tomorrow, every shipped case comes with its invoice.' },
    ],
  },
  2: {
    n: 2, title: 'Scan to invoice, from the case', startsOn: 'A case in Cases', shows: 'Pricing on arrival, the overdue flag, per-line NHS or private, charges, discount, VAT, the ship prompt and late fees', takeaway: 'The invoice is ready before the case is, right on the case.',
    steps: [
      { title: 'A scan arrives, flagged', target: 'limit-flag', path: caseUrl, body: 'Dr. Webb at Smile Genius Manchester has sent a partial denture and a crown. Open the case\'s Billing tab: the case already has its invoice. The red bar is the overdue limit: Dr. Webb owes £675 that\'s overdue against a £600 dentist limit, so the scan was flagged the moment it arrived.', say: 'You know before you start the work that they owe you.' },
      { title: 'Already priced', target: 'case-invoice', path: caseUrl, body: 'Both lines priced from Smile Genius group prices (the account\'s own list): partial denture £395, crown £140. Every line says where its price came from. Change qty or price (typed prices need a reason), or Who pays.', say: 'It\'s priced the moment it lands, from the right list.' },
      { title: 'NHS or private, per line', target: 'line-kind', path: caseUrl, body: 'The denture is on the NHS, the crown is private. Switch the denture line to NHS: it re-prices to the NHS price (£260). The crown stays private. "All lines" sets both at once.', say: 'Mixed NHS and private on one case, line by line.', done: s => !!theCase(s)?.lines.some(l => l.kind === 'NHS') },
      { title: 'Add a charge', target: 'add-charge', path: caseUrl, body: 'The dentist wants it rushed. Add charge › Urgent 48h, £25. Or type any one-off charge with its own VAT.', done: s => !!theCase(s)?.lines.some(l => l.itemId === 'x-urgent' || (l.extra && l.source.startsWith('Typed'))) },
      { title: 'Discount and VAT', target: 'vat', path: caseUrl, body: 'Discount: £ or %, with a reason, shared across the lines. VAT: per line in the table (dental prostheses are exempt; postage is 20%), or on every line from this button.', say: 'Everything you\'d adjust on an invoice, on the case.' },
      { title: 'Preview it', target: 'case-preview', path: caseUrl, body: 'Preview shows the invoice exactly as the practice will get it: the lab\'s full details, bank details for BACS, DAMAS and MHRA numbers. Then back to editing.' },
      { title: 'Mark shipped', target: 'case-ship', path: caseUrl, body: 'When the case ships, Mark shipped. The same prompt opens wherever you ship from: the case, the calendar, or several at once.', say: 'This is the only invoicing moment in your day.', done: s => !!s.ui.ship?.includes(theCase(s)?.id ?? '') || ['sent', 'ready'].includes(theCase(s)?.status ?? '') },
      { title: 'The ship prompt', target: 'ship-prompt', path: caseUrl, body: 'The lines and total, with Discount and Add charge, and Send now · Send later · No invoice. Send now. Because Manchester has invoices unpaid 30+ days, the late payment interest and fixed sums are added to this invoice automatically (Settings › Late payment).', done: s => theCase(s)?.status === 'sent' },
      { title: 'The invoice as emailed', target: 'invoice-pdf', path: theCaseInvoice, body: 'A proper tax invoice: the lab\'s legal name, address, phone, accounts contact, VAT and company numbers, DAMAS and MHRA registrations, the practice\'s billing address, the case and dentist, every line with VAT, the late payment lines, and how to pay by BACS with the reference.', say: 'Quoting the invoice number is what lets payments match themselves later.' },
    ],
  },
  3: {
    n: 3, title: 'Why has this clinic dropped?', startsOn: 'Insights', shows: 'Practice, then dentist, then reasons', takeaway: 'You\'ll know before they stop sending.',
    steps: [
      { title: 'Pick a period', target: 'lab-growth', path: `${base}/insights`, body: 'An owner looks every few weeks, not every day. Pick Month to date, Last 2 months, Last quarter or Last year: work invoiced, cases and remake rate against the period before, the months behind them, and the accounts that moved most. Riverside is the biggest drop.', say: 'Three numbers, whatever period you\'re catching up on.' },
      { title: 'Who to call', target: 'who-to-call', path: `${base}/insights`, body: 'Riverside Dental usually sends about £4,200 of work a month. This month it\'s on course for about £2,400. Open Riverside.', say: 'It tells you who to look at, ranked by money.', done: (_, p) => p.startsWith(riverside) },
      { title: 'One dentist, not the practice', target: 'dentists', path: riverside, body: 'The 12-month bars show the drop starting in October. Dr Patel has gone quiet: last case 31 days ago, and he usually sends every 4 days. Dr Okoro is steady; Dr Ahmed is new.', say: 'The practice isn\'t down. One dentist is.' },
      { title: 'By service', target: 'by-service', path: riverside, body: 'Switch to By service. Implant crowns went from 12 in September to 2 in November; everything else is flat.', say: 'It\'s his implant work that\'s gone.', done: s => s.ui.insightsBy === 'service' },
      { title: 'Open Dr Patel', target: 'dentist-Dr-Patel', path: riverside, body: 'Open Dr Patel.', done: (_, p) => p.includes('/insights/dentist/') },
      { title: 'Possible reasons', target: 'reasons', path: patel, body: 'Eight signals, each worked out from the lab\'s own data. Four apply: remakes (2 of his last 6, shade), late delivery (one case 2 days late), turnaround (7.5 days against his usual 5) and what he sends (implant crowns 11 a month to 1). Price, money, scanner and missing information don\'t. Open any signal for how it\'s worked out and the example from his cases.', say: 'These are facts, not guesses. You decide what to say on the call.' },
      { title: 'Note the call', target: 'add-note', path: patel, body: 'Add a note: "Called, shade issue, sending a shade guide", remind me in 2 weeks. It shows on the account; the reminder lands on Home.', say: 'Next time anyone opens Riverside, they see the call.', done: s => (s.accounts.find(a => a.id === 'acc-riverside')?.notes.length ?? 0) > 0 },
    ],
  },
  4: {
    n: 4, title: '£1,000 arrives', startsOn: 'Home, money to allocate', shows: 'Allocation across 20 invoices, posting to Xero', takeaway: 'One click instead of an hour in Xero.',
    steps: [
      { title: '£1,000 arrives', target: 'todo-allocate', path: base, body: 'Hilltop Dental has 20 unpaid invoices from October and November, £2,340 in all. £1,000 has arrived through the lab\'s Revolut. Open Details first to see the payment, its reference and what Hilltop owes; then Allocate. (With Xero only, someone clicks Hilltop › Record payment.)', say: 'Same button from the home page or the account.', done: (_, p) => p.includes('/allocate/') },
      { title: 'Oldest first', target: 'alloc-list', path: hilltopMoney, body: 'Hilltop\'s 20 open invoices, oldest first. The first nine are ticked: £73, £120, £125, £88, £165, £96.50, £140, £110 and £73, £990.50 in all. £9.50 is left over.', say: 'Oldest first, unless the reference says otherwise.' },
      { title: 'The £9.50', target: 'leftover', path: hilltopMoney, body: 'Choose what happens to the £9.50: part-pay INV-2366 (the default), or keep it as credit on Hilltop\'s account.', say: 'Nothing gets lost in the gaps.' },
      { title: 'Leave out the disputed one', target: 'alloc-INV-2330', path: hilltopMoney, body: 'INV-2330 (£165) is disputed. Click it to leave it out. The £174.50 it frees moves to the next oldest: INV-2366 (£185) is part-paid, £10.50 left.', say: 'If they\'ve disputed one, leave it out.', done: s => !!s.ui.alloc?.excluded.some(id => s.invoices.find(i => i.id === id)?.number === 'INV-2330') },
      { title: 'Confirm', target: 'confirm', path: hilltopMoney, body: 'Confirm: 8 invoices paid, 1 part-paid, 11 still owed (including the disputed one). Hilltop\'s balance drops from £2,340 to £1,340 and the statement updates.', done: s => s.moneyIn.find(m => m.id === 'mi-hilltop')?.status === 'allocated' },
      { title: 'In Xero', target: 'xero-result', path: hilltopMoney, body: 'One batch payment against those invoices. In Xero\'s bank reconciliation the £1,000 line is matched to it; the accountant clicks OK.', say: 'One click in Xero instead of ticking ten invoices.' },
    ],
  },
  5: {
    n: 5, title: 'Month end and money owed', startsOn: 'Home, to do', shows: 'To-do details, dentists in an account, late fees, a credit note on the account, a dentist statement', takeaway: 'Month end in minutes, at practice or dentist level.',
    steps: [
      { title: 'See it before you act', target: 'todo', path: base, body: 'Every line on To do opens to show exactly what\'s behind it: which invoices, which accounts, how much. Bulk actions (Send all, Chase, Charge late fees) only run from inside that list, after you\'ve seen it. Open "accounts overdue".', say: 'Nothing goes out that you haven\'t seen.', done: (_, p) => p.includes('/accounts/') },
      { title: 'Hilltop, by dentist', target: 'dentists-breakdown', path: hilltop, body: 'Hilltop has two dentists. Each row shows cases, work invoiced, what they owe and how late, and their own overdue limit. Click Dr Lee to see the whole account through him: invoices, numbers and statements.', done: (_, p) => p.includes('dentist=') },
      { title: 'Late payment charges', target: 'late-fees', path: `${hilltop}?dentist=Dr%20Lee`, body: 'Invoices unpaid 30+ days carry statutory interest (base rate + 8% a year, per day) and a fixed £40 per invoice under the Late Payment Act. They ride on Hilltop\'s next invoice automatically, or Charge now sends them as their own invoice.', say: 'The law lets you charge it; the lab doesn\'t have to work it out.', done: s => s.invoices.some(i => i.late && i.accountId === 'acc-hilltop') },
      { title: 'A credit note on the account', target: 'account-actions', path: `${hilltop}?dentist=Dr%20Lee`, body: 'Credit note, here on the account: for the whole practice or just Dr Lee, not tied to one invoice (goodwill, a rebate). It\'s numbered, kept as credit or refunded, posted to Xero and shows on the statement. To credit one invoice, open it instead.', done: s => s.creditNotes.some(c => !c.invoiceId && c.accountId === 'acc-hilltop') },
      { title: 'Dr Lee\'s statement', target: 'new-statement', path: `${hilltop}?dentist=Dr%20Lee`, body: 'Statement: month to date or any past month, for the whole account or one dentist. Prepare one for Dr Lee, month to date.', done: s => s.statements.some(st => st.accountId === 'acc-hilltop' && st.dentist === 'Dr Lee' && st.at === today()) },
      { title: 'The statement', target: 'pay-box', path: `${hilltop}?dentist=Dr%20Lee`, body: 'Opening balance, each invoice, payment and credit note, the balance due, ageing, and the lab\'s bank details for BACS. Past statements stay on the account and the Statements tab to open, re-send or download.', say: 'Practice or dentist, this month or any month.' },
    ],
  },
  6: {
    n: 6, title: 'They still don\'t pay', startsOn: 'An overdue account', shows: 'Late payment interest and the fixed sum, the late payment invoice, 30 more days unpaid, the second charge, one invoice\'s history, the rules', takeaway: 'Interest keeps running on the debt, never on the interest, and no day is charged twice.',
    steps: [
      { title: 'Late payment due', target: 'late-fees', path: manchester, body: 'Smile Genius Manchester has three invoices more than 30 days old. For each: the days since it became late, the interest (12% a year: 4% base rate + 8%, per day, on what\'s owed) and the fixed sum of £40, charged once per invoice. Charge now sends them as one invoice.', say: 'The law lets you charge it; the system works it out.', done: s => s.invoices.some(i => i.late && i.accountId === MAN) },
      { title: 'The late payment invoice', target: 'invoice-pdf', path: s => { const i = lateInv(s); return i ? invoiceUrl(i.id) : manchester; }, body: 'One line per charge, each showing its sum: "£280.00 × 12% a year × 20 days", with the dates it covers, and a fixed-sum line per invoice. Issued today, due in 30 days, BACS details and the reference. The yellow note above: this invoice never earns interest itself.' },
      { title: 'A month passes, nothing paid', target: 'late-pass', path: manchester, body: 'The demo can move time: Demo: a month passes (31 days, so the late payment invoice is now past its due date). Manchester pays nothing, neither the three invoices nor the late payment invoice.', done: s => { const i = lateInv(s); return !!i?.dueAt && i.dueAt < today(); } },
      { title: 'Charged again, only for the new days', target: 'late-fees', path: manchester, body: 'Due again, but only interest for the 31 days since the last charge (the period starts where the last one ended). The fixed sum says "charged": it\'s once per invoice. "Charged before" shows what\'s already been billed. Below: the late payment invoice is now overdue. It\'s chased with the statement and counts towards the overdue limit, but it never earns interest: no interest on interest.', say: 'Each month the interest catches up; nothing is charged twice.' },
      { title: 'One invoice, its whole history', target: 'late-ledger', path: s => { const i = s.invoices.find(x => x.number === 'INV-2352'); return i ? invoiceUrl(i.id) : manchester; }, body: 'Open INV-2352: every charge made on it (period, days, interest, fixed sum, and the invoice it went on, marked Unpaid), then what\'s building up now. If they pay part, interest is on the smaller balance from that day. If they pay it all, interest stops that day and the last few days are charged once, then nothing more.' },
      { title: 'The rules, and pausing them', target: 'late-rules', path: manchester, body: 'Open "What happens if they still don\'t pay" for the rules in plain words (the same as Settings › Late payment). Pause for this account stops all charges while you sort things out by phone; a credit note waives any charge already sent.' },
    ],
  },
};
export const stepPath = (st: Step, s: V3State) => (typeof st.path === 'function' ? st.path(s) : st.path);
