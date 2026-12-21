// ── V1 · Lab operations: the data model (the contract every screen reads) ────
// Built from "Lab operations in the portal: end-to-end build spec" (rev 109).
// One sandbox per lab: Northfield Dental Lab (existing lab, Simulation A) and
// Coastline Dental Studio (brand-new lab, Simulation B). Everything is in this
// browser only; nothing is emailed or posted to Xero.
//
// Money is held in pounds with 2 decimals, but every price calculation is done
// in pence (see engine.ts) so half-up rounding is exact (£294.525 → £294.53).

export type LabId = 'northfield' | 'coastline';
export type Role = 'admin' | 'full' | 'assigned' | 'accounts';
/** Who the screens are being shown as. `seesPrices` is the Full view switch; `deptOnly` the Assigned switch. */
export interface Viewer { role: Role; personId: string; seesPrices: boolean; deptOnly: boolean }

export type Kind = 'NHS' | 'Private';
export type VatCode = 'exempt' | 'standard' | 'outside';
export type Unit = 'unit' | 'arch' | 'case' | 'batch' | 'guide' | 'shipment';
export type BillingPoint = 'ship' | 'stages' | 'billnow';
export type Fault = 'lab' | 'shared' | 'practice';

// ── Setup objects ────────────────────────────────────────────────────────────
export interface Department { id: string; name: string; leadId?: string }
export interface Person {
  id: string; name: string; email?: string; role: Role; departments: string[];
  /** Bench-only people: no email, a 4-digit PIN. */ pin?: string;
  seesPrices?: boolean; deptOnly?: boolean; active: boolean; casesTouched?: number; awayUntil?: string;
}
export interface Supplier { id: string; name: string; does: string; leadDays: number; sendBy: string }

export interface Stage { name: string; /** Share of the price, %. */ pct: number; /** Goes out to the practice and back. */ visit?: boolean }
export interface RouteStep { name: string; dept: string; who?: string; supplier?: string; hours?: number; days?: number; visit?: boolean }
export interface Product {
  id: string; code: string; name: string; discipline: string; unit: Unit;
  /** Main list private price. */ price: number; nhs: number | null;
  vat: VatCode; discountable: boolean; billing: BillingPoint; stages?: Stage[];
  route: RouteStep[]; orderTypes: string[]; addOns?: string[];
  /** Round 2: add-ons that join every case using this product (e.g. a printed model on every scan case). Removable on a case before it's billed. */
  autoAddOns?: { productId: string; when: 'scan' | 'impression' | 'always' }[];
  /** Extras: postage, urgent, design rounds. Added per shipment or per case. */ extra?: 'postage' | 'urgent' | 'design' | 'other';
  archived?: boolean; addedBySG?: boolean; version: number;
}
/** A scanner order type that can mean several products. */
export interface OrderTypeMap { orderType: string; scanner: string; productId: string | 'ask' | null; seen: number }

/** Main, practice or dentist list. Fixed prices beat the list's own % off; blank = the list doesn't apply to that product. */
export interface PriceList {
  id: string; name: string; kind: 'main' | 'practice' | 'dentist';
  pctOff: number | null; fixed: Record<string, number>;
  /** Practice ids (practice list) or dentist ids (dentist list). */ appliesTo: string[];
  /** Dentist list limited to some practices (empty = every practice). */ onlyAt?: string[];
  /** VAT by price list: 'none' sets every line priced from it to no VAT (e.g. Rodericks share the lab's VAT number). */ vat?: 'none' | null;
  note?: string; from?: string;
  /** Round 2: a band (e.g. Private Premium). Assigned with Practice.bandId / Dentist.bandId, it replaces the main list even when dearer.
   *  For a band, a negative pctOff is a mark-up on main (−15 = main +15%). */ band?: boolean;
}

export interface Group { id: string; name: string; headOffice: { name: string; email: string; pays: boolean; limit: number | null }; practiceIds: string[] }
export interface Contact { address: string; invoices: boolean; statements: boolean }
export interface Practice {
  id: string; name: string; groupId?: string; emails: Contact[]; address: string[];
  /** Days, 'eom' = end of the following month, or a set day of the following month. null = lab default. */ terms: Terms;
  limit: number | null; limitCounts: 'overdue' | 'all'; overLimit: OverLimitMode;
  cadence: 'shipment' | 'month-end'; statementLevel: 'practice' | 'dentist';
  postageOncePerDay: boolean; postage: 'royal-mail' | 'collection';
  xeroContact?: string | null; status: 'new' | 'active';
  /** Owed from before go-live (from Xero, or typed when not connected). */ opening: number; openingPaid: number;
  credit: number; onStop?: string | null; lateOff?: boolean; reminders: 'lab' | 'none' | 'later';
  /** Order of the month-end run. */ order: number;
  /** Bank payer names remembered for matching money in. */ payerNames?: string[];
  /** Round 2: account number (imported from the old system), printed on documents and matched in bank references. */ accountNo?: string;
  /** Round 2: the band this account is priced from (a PriceList with band: true). */ bandId?: string;
  /** Round 2: how invoices reach them. Missing = email every invoice. */ delivery?: Delivery;
}
/** Round 2: payment terms. */
export type Terms = number | 'eom' | { dayOfNextMonth: number } | null;
/** Round 2: what happens when an account is over its limit. 'hold' puts new cases On Hold (Lab) until released. */
export type OverLimitMode = 'flag' | 'confirm' | 'hold' | 'none';
export interface Delivery { mode: 'every' | 'statements-only' | 'group-central'; printWithCase: boolean }
export interface Dentist {
  id: string; name: string; gdc?: string; emails: string[]; limit: number | null; credit: number; opening: number; payerNames?: string[]; duplicateOf?: string;
  /** Round 2 (self-paying dentists): account number, band (beats the practice's band), delivery. */ accountNo?: string; bandId?: string; delivery?: Delivery;
}
/** The dentist-at-practice link: who pays, and whether the practice's prices apply to a self-paying dentist. */
export interface Link { dentistId: string; practiceId: string; payer: 'practice' | 'dentist' | 'group'; practicePricesApply: boolean; statementLevel?: 'practice' | 'dentist' }

// ── Cases and lines ──────────────────────────────────────────────────────────
export type LineStatus = 'Received' | 'Accepted' | 'In Queue' | 'In Production' | 'On Hold (Lab)' | 'On Hold (Practice)' | 'Quality Control' | 'Shipped' | 'Delivered' | 'Not Approved' | 'Cancelled';
/** Why a line has its price: the winner and every candidate checked. Never printed. */
export interface Why { source: 'typed' | 'nhs' | 'main' | 'practice' | 'dentist' | 'remake' | 'extra' | 'unmapped'; label: string; text: string; candidates: { label: string; price: number; skipped?: string }[] }
export interface Payer { type: 'practice' | 'dentist' | 'group'; id: string }
export interface Line {
  id: string; jobNo: string; productId: string | null; desc: string; qty: number; teeth?: string; kind: Kind;
  /** Pinned unit price (pounds) and why. */ unit: number; why: Why; typed?: { by: string; reason: string };
  payer: Payer; status: LineStatus; step: string; stepIdx: number; label?: 'At practice' | 'With supplier' | 'At risk' | null;
  /** Staged products: stages already billed (count). */ stagesBilled: number;
  /** Invoice numbers this line went on, per stage. */ billed: { inv: string; stage?: number; amount: number }[];
  ready: boolean; noInvoice?: string; supplier?: { id: string; backBy: string; back?: string };
  remakeOf?: string; fault?: Fault; productVersion: number; vatOverride?: VatCode | null;
  /** Round 2: added automatically by a product's autoAddOns. */ autoAdded?: boolean;
}
export interface Question { id: string; lineId?: string; type: 'map' | 'nhs' | 'units' | 'ask'; text: string; options: string[]; answer?: string; by?: string }
export interface Case {
  id: string; caseNo: string; practiceId: string; dentistId: string; patient: string;
  due: string | null; requested: string | null; input: 'scan' | 'impression'; scanner?: string;
  receivedAt: string; accepted: boolean; lines: Line[]; questions: Question[];
  discount: { mode: 'amount' | 'percent'; value: number; reason: string; lineId?: string } | null;
  note: string; urgent?: boolean; timeline: { at: string; text: string; by?: string }[];
  flags: { overLimit?: string; duplicateOf?: string; noEmail?: boolean; newPractice?: boolean; waitingConfirm?: boolean;
    /** Round 2: held for overdue money (account set to 'hold'). The reason; cleared by release. */ held?: string };
  history?: boolean; photo?: boolean; tracking?: string;
}

// ── Money documents ──────────────────────────────────────────────────────────
export interface InvLine { /** Not discountable (percent discounts skip it). */ noDiscount?: boolean; desc: string; caseId?: string; caseNo?: string; patient?: string; dentist?: string; lineId?: string; stage?: string; qty: number; unit: number; vat: VatCode; kind?: Kind; late?: boolean }
export type InvStatus = 'draft' | 'ready' | 'sent' | 'part-paid' | 'paid' | 'credited' | 'void' | 'no-invoice' | 'month-end';
export interface Invoice {
  id: string; number: string | null; payer: Payer; practiceId: string; lines: InvLine[];
  discount: { mode: 'amount' | 'percent'; value: number; reason: string } | null;
  status: InvStatus; issuedAt: string | null; dueAt: string | null; paid: number; credited: number;
  payments: { at: string; amount: number; from: string }[]; creditUsed?: number;
  /** Late payment charges invoice; imported from Xero; month-end invoice for a month. */ late?: boolean; imported?: boolean; monthEnd?: string;
  disputed?: boolean; reissueOf?: string; reissuedAs?: string; note?: string;
  lateCharged?: { to: string; interest: number }; compCharged?: boolean;
  xero: 'posted' | 'queued' | 'not-connected' | 'none'; timeline: { at: string; text: string }[];
  /** The dentist the work is for (one per case invoice). */ dentistId?: string;
}
export interface CreditNote { id: string; number: string; invoiceId: string | null; payer: Payer; practiceId: string; at: string; lines: { desc: string; qty: number; price: number; vat: VatCode }[]; reason: string; apply: 'invoice' | 'credit' | 'refund'; total: number }
export interface StRow { dentist?: string; date: string; ref: string; desc: string; caseRef?: string; debit: number; credit: number; balance: number }
export interface Statement {
  id: string; number: string; payer: Payer; dentistId?: string | null; month: string; kind: 'month-end' | 'month-to-date';
  from: string; to: string; at: string; opening: number; closing: number; rows: StRow[];
  aged: { current: number; d30: number; d60: number; d90: number };
  status: 'draft' | 'sent' | 'replaced'; sentTo: string[]; replaces?: string; replacedBy?: string; reason?: string; byPost?: boolean;
}
export interface MoneyIn {
  id: string; at: string; amount: number; payer: string; ref: string; via: MoneyVia; to: Payer | null; status: 'to-allocate' | 'allocated'; result?: string;
  /** Round 2: how the payer was found, and the raw bank-feed text. */ matchedBy?: MatchedBy; bankRef?: string;
}
export type MoneyVia = 'Bank feed' | 'Recorded' | 'CSV' | 'Xero bank feed' | 'Revolut';
export type MatchedBy = 'invoice-no' | 'payer-name' | 'account-no' | 'manual';

// ── The lab ──────────────────────────────────────────────────────────────────
export interface Business {
  name: string; address: string[]; phone: string; email: string; contact: string; companyNo: string;
  vatRegistered: boolean; vatNumber: string; damas: string; mhra: string;
  bank: { name: string; accountName: string; sortCode: string; accountNo: string; iban: string; bic: string };
  terms: number; prefixes: { inv: string; cn: string; st: string; job: string }; next: { inv: number; cn: number; st: number; job: number };
}
export interface BillingRules {
  onShip: 'ask' | 'auto' | 'later'; partShipped: 'now' | 'hold'; photo: 'off' | 'optional' | 'required';
  remake: Record<Fault, number>; practicePricesForSelfPaying: boolean;
  late: { on: boolean; auto: boolean; baseRate: number; margin: number; afterDays: number; compensation: boolean };
  limits: { on: boolean; practice: number; dentist: number };
  reminders: { on: boolean; days: number[] };
  /** Round 2: post £0 invoices to Xero (off by default: they stay out). */ zeroToXero?: boolean;
}
export interface SetupState {
  /** Steps 0 to 8. 0 only for a lab with nothing connected. */
  done: Record<number, boolean>; assigned: Record<number, string | undefined>;
  production: { on: boolean; mode?: 'new' | 'with-current'; from?: string };
  invoicing: { on: boolean; from?: string; chosenOnly?: string[] };
  hidden?: boolean;
}
export interface LabState {
  id: LabId; name: string; today: string; business: Business; rules: BillingRules; setup: SetupState;
  xero: { connected: boolean; lockDate: string | null; queue: number; log: { at: string; text: string }[] };
  departments: Department[]; people: Person[]; suppliers: Supplier[];
  products: Product[]; orderTypes: OrderTypeMap[]; lists: PriceList[];
  groups: Group[]; practices: Practice[]; dentists: Dentist[]; links: Link[];
  cases: Case[]; invoices: Invoice[]; creditNotes: CreditNote[]; statements: Statement[]; moneyIn: MoneyIn[];
  closedMonths: string[]; reopened: { month: string; reason: string } | null;
  notes: { at: string; by: string; practiceId: string; text: string; remind?: string }[];
  /** Simulation script: ids of events already played. */ played: string[];
}
export interface Tour { scenario: string; variant: string; step: number }
export interface LabOpsState { v: number; lab: LabId; viewer: Viewer; labs: Record<LabId, LabState>; tour: Tour | null; undo: { label: string; until: number; snapshot: string } | null }
