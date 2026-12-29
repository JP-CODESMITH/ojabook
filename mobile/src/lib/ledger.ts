/* ==========================================================================
   Ojabook ledger domain logic (mobile copy)
   --------------------------------------------------------------------------
   Pure functions shared in spirit with the web app's src/lib/store.ts. The
   storage key and record shape stay compatible with the web app and the legacy
   PWA, so backups move between web and mobile unchanged.

   This file has no React Native or browser dependencies and is covered by
   mobile/tests/ledger.test.ts.
   ========================================================================== */

export const STORAGE_KEY = 'ledger.v1'

export type RecType = 'sale' | 'exp'

export interface Payment {
  date: string
  amount: number
}

/** A single ledger record. `paid` is only meaningful for sales. */
export interface Rec {
  id: string
  type: RecType
  date: string
  item: string
  amount: number
  paid: number
  cust?: string
  cat?: string
  payments?: Payment[]
}

export interface Ledger {
  biz: string
  recs: Rec[]
}

export type Range = 'today' | 'week' | 'month' | 'all'

export const RANGES: readonly { value: Range; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
]

export const CATEGORIES = [
  'Stock / goods',
  'Transport',
  'Labour',
  'Feed / seed / fertilizer',
  'Rent',
  'Other',
] as const

/* ---------------------------------------------------------------- helpers */

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function today(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export function naira(n: number): string {
  const value = Math.round(n)
  const sign = value < 0 ? '-' : ''
  return sign + '\u20a6' + Math.abs(value).toLocaleString('en-NG')
}

/** Money still owed on a record (sales only). */
export function owed(r: Rec): number {
  return r.type === 'sale' ? Math.max(0, r.amount - r.paid) : 0
}

export function dateInRange(date: string, range: Range): boolean {
  if (range === 'all') return true
  const t = new Date(date + 'T00:00:00')
  const n = new Date(today() + 'T00:00:00')
  const days = (n.getTime() - t.getTime()) / 864e5
  if (range === 'today') return days === 0
  if (range === 'week') return days >= 0 && days < 7
  if (range === 'month') {
    return t.getFullYear() === n.getFullYear() && t.getMonth() === n.getMonth()
  }
  return true
}

export function inRange(r: Rec, range: Range): boolean {
  return dateInRange(r.date, range)
}

export interface CashEvent {
  date: string
  amount: number
}

/**
 * Cash actually received on a sale, split by the date it arrived.
 *
 * The payment recorded when the sale is created is attributed to the sale
 * date; later debt payments keep their own recorded date. The running budget
 * caps the total at `paid`, so stale or inconsistent `payments` entries can
 * never report more cash than was received.
 */
export function receivedEvents(r: Rec): CashEvent[] {
  if (r.type !== 'sale') return []
  let budget = r.paid
  const events: CashEvent[] = []
  const payments = [...(r.payments ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
  for (const p of payments) {
    if (budget <= 0) break
    const take = Math.min(p.amount, budget)
    if (take > 0) events.push({ date: p.date, amount: take })
    budget -= take
  }
  if (budget > 0) events.push({ date: r.date, amount: budget })
  return events
}

export function sortRecs(recs: Rec[]): Rec[] {
  return [...recs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
  )
}

export interface Summary {
  /** Sales billed in the period (sale amounts, paid or not). */
  sales: number
  /** Cash actually received in the period. */
  collected: number
  expenses: number
  /** Cash received minus expenses. */
  profit: number
  /** Outstanding debt across all time. */
  owed: number
}

export function summarize(recs: Rec[], range: Range): Summary {
  const rows = recs.filter((r) => inRange(r, range))
  const sales = rows
    .filter((r) => r.type === 'sale')
    .reduce((a, r) => a + r.amount, 0)
  const expenses = rows
    .filter((r) => r.type === 'exp')
    .reduce((a, r) => a + r.amount, 0)
  const collected = recs
    .flatMap(receivedEvents)
    .reduce((a, e) => a + (dateInRange(e.date, range) ? e.amount : 0), 0)
  const owedTotal = recs.reduce((a, r) => a + owed(r), 0)
  return {
    sales,
    collected,
    expenses,
    profit: collected - expenses,
    owed: owedTotal,
  }
}

export interface DebtGroup {
  name: string
  recs: Rec[]
  total: number
}

export function groupDebts(recs: Rec[]): DebtGroup[] {
  const by = new Map<string, Rec[]>()
  for (const r of recs) {
    if (owed(r) > 0) {
      const name = r.cust || 'Unnamed'
      const list = by.get(name) ?? []
      list.push(r)
      by.set(name, list)
    }
  }
  return [...by.entries()]
    .map(([name, list]) => ({
      name,
      recs: list,
      total: list.reduce((a, r) => a + owed(r), 0),
    }))
    .sort((a, b) => b.total - a.total)
}

/** Apply a payment across a customer's debts, oldest first. */
export function allocatePayment(
  recs: Rec[],
  name: string,
  amount: number,
): Rec[] {
  const list = recs
    .filter((r) => owed(r) > 0 && (r.cust || 'Unnamed') === name)
    .sort((a, b) => a.date.localeCompare(b.date))

  let remaining = amount
  const updates = new Map<string, Rec>()
  for (const r of list) {
    if (remaining <= 0) break
    const take = Math.min(remaining, owed(r))
    remaining -= take
    updates.set(r.id, {
      ...r,
      paid: r.paid + take,
      payments: [...(r.payments ?? []), { date: today(), amount: take }],
    })
  }
  return recs.map((r) => updates.get(r.id) ?? r)
}

/* -------------------------------------------------------- export / import */

export function toCsv(recs: Rec[]): string {
  const q = (s: unknown) => '"' + String(s ?? '').replace(/"/g, '""') + '"'
  const lines = ['Date,Type,Item,Amount,Paid,Owed,Customer,Category']
  ;[...recs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((r) =>
      lines.push(
        [
          r.date,
          r.type === 'sale' ? 'Sale' : 'Expense',
          q(r.item),
          r.amount,
          r.type === 'sale' ? r.paid : '',
          owed(r),
          q(r.cust),
          q(r.cat),
        ].join(','),
      ),
    )
  return lines.join('\n')
}

export function emptyLedger(): Ledger {
  return { biz: '', recs: [] }
}

export function parseBackup(text: string): Ledger {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('That file is not a valid Ojabook backup.')
  }
  if (
    !data ||
    typeof data !== 'object' ||
    !Array.isArray((data as Ledger).recs)
  ) {
    throw new Error('That file is not a valid Ojabook backup.')
  }
  return normalizeLedger(data)
}

/* -------------------------------------------------------------- normalize */

function normalizeRec(value: unknown): Rec | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (v.type !== 'sale' && v.type !== 'exp') return null
  const amount = Number(v.amount)
  if (!Number.isFinite(amount)) return null
  const paid =
    v.type === 'sale' && Number.isFinite(Number(v.paid))
      ? Number(v.paid)
      : amount
  const rec: Rec = {
    id: typeof v.id === 'string' && v.id ? v.id : uid(),
    type: v.type,
    date: typeof v.date === 'string' ? v.date : today(),
    item: typeof v.item === 'string' ? v.item : '',
    amount,
    paid,
  }
  if (typeof v.cust === 'string' && v.cust) rec.cust = v.cust
  if (typeof v.cat === 'string' && v.cat) rec.cat = v.cat
  if (Array.isArray(v.payments)) {
    rec.payments = v.payments
      .map((p) => {
        const pay = p as Record<string, unknown>
        return {
          date: typeof pay.date === 'string' ? pay.date : today(),
          amount: Number(pay.amount) || 0,
        }
      })
      .filter((p) => p.amount > 0)
  }
  return rec
}

export function normalizeLedger(value: unknown): Ledger {
  if (!value || typeof value !== 'object') return emptyLedger()
  const v = value as Record<string, unknown>
  const recs = Array.isArray(v.recs)
    ? v.recs.map(normalizeRec).filter((r): r is Rec => r !== null)
    : []
  return { biz: typeof v.biz === 'string' ? v.biz : '', recs }
}
