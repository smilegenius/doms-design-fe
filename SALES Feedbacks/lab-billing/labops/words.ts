import type { Delivery, InvStatus, LineStatus, MatchedBy, MoneyVia, OverLimitMode, Role, Why } from './model';

// ── V1 · One set of words, everywhere ───────────────────────────────────────
// Screens use these labels and explanations so the same thing is always called
// the same name. Plain words; no jargon on screen ("Who pays", not "payer").

/** The glossary: term → one plain sentence. Shown on hover and in Help. */
export const GLOSSARY: Record<string, string> = {
  'Case': 'One order from a dentist for one patient. A case has one or more lines.',
  'Line': 'One thing to make, such as a crown on UL6. Each line has its own price, status and step.',
  'Job number': 'The case number plus the line, such as NF-5101-1. It is on the docket and the invoice.',
  'Product': 'Something the lab makes or charges for, with a main price, an NHS price if it has one, and its steps.',
  'Order type': 'What a scanner calls a product. Map it once and every case from that scanner is priced.',
  'Ask each time': 'An order type that can mean several products. The lab picks the product on each case.',
  'Main list': "The lab's standard private prices.",
  'Practice list': 'Prices for one practice or several (for example a whole group). A fixed price, or a % off the main list.',
  'Dentist list': "Prices for one dentist, at every practice or only some.",
  'Lowest price wins': 'Each private line gets the lowest of its main, practice and dentist prices. NHS lines take the NHS price. Typed prices always win.',
  'Not discountable': 'Percent discounts skip it (postage, bought-in parts, precious metal). A fixed price on a list still applies.',
  'Who pays': 'The practice, the dentist (pays their own bills), or the group head office.',
  'Draft': 'The invoice the case builds as it is priced. Nothing is sent until it ships and you choose Send now.',
  'Ready to send': 'Invoices made at ship but not sent yet. Send them in one go from Invoices.',
  'Bill now': 'Invoice chosen lines today, such as an aligner plan the dentist approved. The rest stays on the draft.',
  'Stage': 'A share of a staged product, such as a denture: bite block, try-in, finish. Each stage bills its share when it ships.',
  'Part-shipped': 'Some lines ship and some stay. Invoice what ships now, or hold it until the case is complete.',
  'Postage': 'Added once per shipment per address per day, on the practice’s invoice if the practice pays.',
  'Urgent': 'Added once per case, with the line that was rushed.',
  'Remake': 'A new line linked to the original. Our fault 0%, shared fault 50%, practice fault 100% of the price.',
  'Month-end account': 'Lines go on one invoice sent at month end, each still showing its case and patient.',
  'Statement': 'Everything on an account for a month: balance from before, invoices, payments, credits, what is overdue.',
  'Opening balance': 'What a practice owed before go-live. It opens their first statement and can be paid like an invoice.',
  'Reopen a month': 'Needed to date a credit note in a closed month. Give a reason; then regenerate the statements that changed.',
  'Regenerate': 'Rebuilds a statement with a new number. The old one stays on file, marked "Replaced by".',
  'Credit note': 'Takes money off a sent invoice, or puts credit on the account. Sent documents are never edited.',
  'Void and reissue': 'For a sent invoice with nothing paid, such as the wrong payer. The new one gets the next number.',
  'Allocation': 'Matching money in to what is owed: invoices named in the reference, then the whole balance, then one exact invoice, then oldest first.',
  'Account credit': 'Money the account can use on its next invoice. Offered in the ship prompt as "Use £… credit".',
  'Late payment charges': 'Interest (base rate + 8%) per day on what is overdue, plus a fixed sum once per invoice (£40 / £70 / £100). Never on disputed invoices.',
  'Overdue limit': 'Most an account may owe overdue. Over it, new cases are flagged for accounts; production sees nothing.',
  'On stop': 'Accepting new cases from the account needs a confirmation from accounts.',
  'At risk': 'The line may miss its due date, or a supplier is late back.',
  'At practice': 'The work is out for a visit (bite block, try-in). The lab’s clock is paused.',
  'Not connected': 'No accounting software yet. Invoices still go out; postings wait in a queue until Xero is connected.',
  'Sees prices': 'A Full view user who can see £ and answer the ship prompt, but can’t credit or void.',
  // Round 2 (spec rev 125)
  'Band': 'A price list some accounts are priced from instead of the main list (for example Private Premium). It applies even when main is cheaper; a dentist’s own list still wins when lower.',
  'Automatic add-on': 'A product that joins every case using another product, such as a printed model on every scan case. Remove it on a case if it isn’t needed.',
  'Account number': 'The number an account had in your old system. It is printed on invoices and statements and matches payments that quote it.',
  'Bank feed': 'Payments arriving from your bank through Xero or Revolut every few minutes. Each one is matched to an account, then allocated.',
  'Held for overdue money': 'A new case from an account over its limit, put On Hold (Lab). The practice isn’t told. Accounts release it, or it releases itself when the balance drops under the limit.',
  'New invoice': 'An invoice on an account that doesn’t come from a case: typed lines or catalog products, for a practice or a self-paying dentist.',
  'Set day terms': 'Payment due by a set day of the following month, such as the 28th.',
};
/** Round 2: what happens when an account is over its limit. */
export const OVER_LIMIT: Record<OverLimitMode, { label: string; text: string }> = {
  flag: { label: 'Flag only (default)', text: 'A red bar for Admin and Accounts. Production carries on.' },
  confirm: { label: 'Confirm before accepting', text: 'Accepting a new case needs Admin or Accounts to confirm.' },
  hold: { label: 'Put new cases on hold automatically', text: 'New cases go On Hold (Lab); the practice isn’t told. Accounts release them, or they release themselves when the balance drops under the limit.' },
  none: { label: 'Do nothing', text: 'No flag and no hold.' },
};
/** Round 2: how invoices reach an account. */
export const DELIVERY: Record<Delivery['mode'], { label: string; text: string }> = {
  every: { label: 'Email every invoice', text: 'Each invoice is emailed when it is sent.' },
  'statements-only': { label: 'Statements only', text: 'Invoices aren’t emailed one by one; they appear on the month-end statement.' },
  'group-central': { label: 'Group’s central accounts only', text: 'Invoices go to the group head office’s accounts email, not the practice.' },
};
export const PRINT_WITH_CASE = 'Print with case: the invoice and the patient’s statement go in the box, even when emailed.';
/** Round 2: how a payment's payer was found. */
export const MATCHED_BY: Record<MatchedBy, string> = {
  'invoice-no': 'Invoice number in the reference', 'payer-name': 'Practice or dentist name (or a bank name remembered for them)', 'account-no': 'Account number in the reference', manual: 'Chosen by hand',
};
/** Round 2: where money came from. */
export const MONEY_VIA: Record<MoneyVia, string> = { 'Bank feed': 'Bank feed', Recorded: 'Recorded by hand', CSV: 'Bank statement (CSV)', 'Xero bank feed': 'Xero bank feed', Revolut: 'Revolut feed' };

/** Roles, as shown in Team and access and the "Viewing as" switch. */
export const ROLE: Record<Role, { label: string; text: string }> = {
  admin: { label: 'Admin', text: 'Everything, including setup, prices and team.' },
  full: { label: 'Full view', text: 'Every case and step. Prices only with Sees prices.' },
  assigned: { label: 'Assigned', text: 'Their own lines and their departments’ queue. No prices.' },
  accounts: { label: 'Accounts', text: 'Invoices, statements, money in, credit control. No production changes.' },
};

/** Line statuses → what to call them and what they mean. */
export const LINE_STATUS: Record<LineStatus, string> = {
  'Received': 'Arrived, not accepted yet', 'Accepted': 'Accepted', 'In Queue': 'Waiting for its first step', 'In Production': 'Being made',
  'On Hold (Lab)': 'Paused by the lab', 'On Hold (Practice)': 'At the practice (visit)', 'Quality Control': 'Ready to ship', 'Shipped': 'Shipped',
  'Delivered': 'Delivered', 'Not Approved': 'Not approved', 'Cancelled': 'Cancelled',
};
/** Invoice statuses as tabs and pills. */
export const INV_STATUS: Record<InvStatus, string> = {
  draft: 'Draft', ready: 'Ready to send', sent: 'Sent', 'part-paid': 'Part paid', paid: 'Paid', credited: 'Credited', void: 'Void', 'no-invoice': 'No invoice', 'month-end': 'Month end (building)',
};
/** Where a price came from (the "Why?" badge). */
export const PRICE_SOURCE: Record<Why['source'], string> = {
  typed: 'Typed', nhs: 'NHS price', main: 'Main list', practice: 'Practice list', dentist: 'Dentist list', remake: 'Remake', extra: 'Extra', unmapped: 'Not mapped yet',
};

/** The "Why?" behind automatic things (flags, numbers, choices). */
export const WHY = {
  lowestWins: 'Every private line gets the lowest of its main, practice and dentist prices. A fixed price on a list beats that list’s %.',
  nhs: 'NHS lines take the NHS price. Lists don’t change NHS prices.',
  typed: 'A typed price wins and is never re-priced. Only changing the product clears it.',
  notDiscountable: 'This product isn’t discountable, so percentages skip it. A fixed price on a list still applies.',
  selfPaying: 'Self-paying dentists still get the practice’s prices when they’re lower (Billing rules can turn this off).',
  postage: 'Postage is charged once per shipment to an address per day, on the practice’s invoice when the practice pays.',
  urgent: 'Urgent is charged once per case, with the line that was rushed.',
  stages: 'Each stage bills its share when it ships. The last stage takes any rounding, so the stages add up to the price.',
  zeroStage: 'This stage is 0%, so it ships without an invoice.',
  partShipped: 'Some lines are staying. Invoice what ships now, or hold everything until the case is complete.',
  question: 'Answer the question first. Until then you can ship and send later, but not Send now.',
  noEmail: 'This practice has no billing email, so the invoice prints with the case. Add an email to send it.',
  overLimit: 'Over the overdue limit: accounts see a red bar. Production sees nothing and the work carries on.',
  onStop: 'The account is on stop: accepting new cases needs accounts to confirm.',
  late: 'Interest per day on what’s overdue, at base rate + 8% a year, plus a fixed sum once per invoice. Disputed invoices are never charged.',
  dueMoved: 'The due date fell on a closure day, so it moved to the working day before. The clinic is told.',
  supplierLate: 'The supplier is late back, so the line is At risk.',
  remake: 'A remake is a new line linked to the original. The original invoice stays: the first piece was supplied.',
  closedMonth: 'The month is closed. Reopen it with a reason to date something in it.',
  regenerate: 'Regenerating gives the statement a new number. The old one stays on file as "Replaced by".',
  noChanges: (n: string) => `No changes since ${n}.`,
  allocation: 'Money is matched in this order: invoice numbers in the reference, the whole balance, one exact invoice, the practice name, dentist name or account number in the reference, then oldest first. If no one can be identified, it waits on To do.',
  band: (name: string) => `Priced from the band ${name} instead of the main list, even where main is cheaper. A dentist's own list still wins when lower.`,
  autoAddOn: 'Added automatically with this product. Remove it if this case doesn’t need it: no charge is made.',
  held: 'This account is over its limit and set to hold new cases. Release it to start work; it releases itself when the balance drops under the limit.',
  zeroXero: 'This invoice is £0.00, so it isn’t posted to Xero (Settings can change this).',
  unmatched: 'No invoice number, name or account number in this payment matched an account. Choose who paid, then allocate.',
  terms28: 'Due by a set day of the following month.',
  opening: 'What the practice owed before go-live. It opens their first statement and can be paid like an invoice.',
  vatNone: 'This lab isn’t VAT registered, so no VAT appears anywhere.',
  blind: 'You can’t see prices, so there’s no ship prompt. The invoice waits in Ready to send for accounts.',
  lastAdmin: 'The last Admin can’t be downgraded. Make someone else Admin first.',
  xeroQueue: 'Xero isn’t connected. Invoices still go to practices; postings wait here as "Not yet in Xero".',
} as const;

/** Buttons and short labels, so each action is named the same everywhere. */
export const ACTION = {
  sendNow: 'Send now', later: 'Ship, send later', noInvoice: 'No invoice', billNow: 'Bill now', ship: 'Ship', accept: 'Accept', bookIn: 'Book in',
  doneNext: 'Done → next', remake: 'Remake', credit: 'Credit note', voidReissue: 'Void and reissue', allocate: 'Allocate', reopen: 'Reopen', regenerate: 'Regenerate',
  monthEnd: 'Run month end', useCredit: (amount: string) => `Use ${amount} credit`, undo: 'Undo',
} as const;
