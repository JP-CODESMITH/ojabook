import { useSyncExternalStore } from 'react'

/* ==========================================================================
   Ojabook data layer
   --------------------------------------------------------------------------
   Everything that reads or writes stored records lives here. Components use
   the exported hooks/functions only, so the storage backend (localStorage
   today, SQLite-in-the-browser later) can be swapped in this one file.

   Storage key and record shape are kept compatible with the legacy vanilla
   app so existing user data loads unchanged.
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
  jobs: Job[]
  bizType?: BizType
}

export type BizType = 'goods' | 'services' | 'both'
export type JobStatus = 'not_started' | 'in_progress' | 'delivered' | 'fully_paid'
export type PaymentKind = 'deposit' | 'part' | 'final'

export interface JobPayment {
  id: string
  date: string
  amount: number
  kind: PaymentKind
}

export interface JobExpense {
  id: string
  date: string
  amount: number
  item: string
}

export interface Job {
  id: string
  title: string
  customer: string
  phone?: string
  dueDate: string
  price: number
  status: JobStatus
  createdDate: string
  payments: JobPayment[]
  expenses: JobExpense[]
}

export const BIZ_TYPES: readonly { value: BizType; label: string }[] = [
  { value: 'goods', label: 'I buy and sell goods' },
  { value: 'services', label: 'I offer services' },
  { value: 'both', label: 'Both' },
]

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  delivered: 'Delivered',
  fully_paid: 'Fully paid',
}

export const PAYMENT_KINDS: readonly { value: PaymentKind; label: string }[] = [
  { value: 'deposit', label: 'Deposit' },
  { value: 'part', label: 'Part-payment' },
  { value: 'final', label: 'Final' },
]

export function jobsEnabled(ledger: Ledger): boolean {
  return ledger.bizType === 'services' || ledger.bizType === 'both'
}

export function jobPaid(job: Job): number {
  return job.payments.reduce((a, p) => a + p.amount, 0)
}

export function jobSpent(job: Job): number {
  return job.expenses.reduce((a, e) => a + e.amount, 0)
}

export function jobBalance(job: Job): number {
  return Math.max(0, job.price - jobPaid(job))
}

export function jobProfit(job: Job): number {
  return jobPaid(job) - jobSpent(job)
}

/** Fully paid is enforced by payments; otherwise the chosen stage applies. */
export function jobStatus(job: Job): JobStatus {
  if (job.price > 0 && jobPaid(job) >= job.price) return 'fully_paid'
  return job.status === 'fully_paid' ? 'delivered' : job.status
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

export function summarize(
  recs: Rec[],
  range: Range,
  jobs: Job[] = [],
): Summary {
  const rows = recs.filter((r) => inRange(r, range))
  const sales =
    rows.filter((r) => r.type === 'sale').reduce((a, r) => a + r.amount, 0) +
    jobs
      .filter((j) => dateInRange(j.createdDate, range))
      .reduce((a, j) => a + j.price, 0)
  const expenses =
    rows.filter((r) => r.type === 'exp').reduce((a, r) => a + r.amount, 0) +
    jobs
      .flatMap((j) => j.expenses)
      .filter((e) => dateInRange(e.date, range))
      .reduce((a, e) => a + e.amount, 0)
  const collected =
    recs
      .flatMap(receivedEvents)
      .reduce((a, e) => a + (dateInRange(e.date, range) ? e.amount : 0), 0) +
    jobs
      .flatMap((j) => j.payments)
      .reduce((a, p) => a + (dateInRange(p.date, range) ? p.amount : 0), 0)
  const owedTotal =
    recs.reduce((a, r) => a + owed(r), 0) +
    jobs.reduce((a, j) => a + jobBalance(j), 0)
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
  jobs: Job[]
  total: number
  phone?: string
}

export function groupDebts(recs: Rec[], jobs: Job[] = []): DebtGroup[] {
  const by = new Map<
    string,
    { recs: Rec[]; jobs: Job[]; phone?: string }
  >()
  const group = (name: string) => {
    const g = by.get(name) ?? { recs: [], jobs: [] }
    by.set(name, g)
    return g
  }
  for (const r of recs) {
    if (owed(r) > 0) group(r.cust || 'Unnamed').recs.push(r)
  }
  for (const j of jobs) {
    if (jobBalance(j) > 0) {
      const g = group(j.customer || 'Unnamed')
      g.jobs.push(j)
      if (!g.phone && j.phone) g.phone = j.phone
    }
  }
  return [...by.entries()]
    .map(([name, g]) => ({
      name,
      recs: g.recs,
      jobs: g.jobs,
      total:
        g.recs.reduce((a, r) => a + owed(r), 0) +
        g.jobs.reduce((a, j) => a + jobBalance(j), 0),
      ...(g.phone ? { phone: g.phone } : {}),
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

/** Pay a customer's manual debts and jobs, oldest first, in one action. */
export function allocatePaymentAcross(
  ledger: Ledger,
  name: string,
  amount: number,
): Ledger {
  const items: (
    | { kind: 'rec'; date: string; rec: Rec }
    | { kind: 'job'; date: string; job: Job }
  )[] = [
    ...ledger.recs
      .filter((r) => owed(r) > 0 && (r.cust || 'Unnamed') === name)
      .map((rec) => ({ kind: 'rec' as const, date: rec.date, rec })),
    ...ledger.jobs
      .filter((j) => jobBalance(j) > 0 && (j.customer || 'Unnamed') === name)
      .map((job) => ({
        kind: 'job' as const,
        date: job.createdDate,
        job,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date))

  let remaining = amount
  const recUpdates = new Map<string, Rec>()
  const jobUpdates = new Map<string, Job>()
  for (const item of items) {
    if (remaining <= 0) break
    if (item.kind === 'rec') {
      const r = item.rec
      const take = Math.min(remaining, owed(r))
      remaining -= take
      recUpdates.set(r.id, {
        ...r,
        paid: r.paid + take,
        payments: [...(r.payments ?? []), { date: today(), amount: take }],
      })
    } else {
      const j = item.job
      const balance = jobBalance(j)
      const take = Math.min(remaining, balance)
      remaining -= take
      jobUpdates.set(j.id, {
        ...j,
        payments: [
          ...j.payments,
          {
            id: uid(),
            date: today(),
            amount: take,
            kind: take >= balance ? 'final' : 'part',
          },
        ],
      })
    }
  }
  return {
    ...ledger,
    recs: ledger.recs.map((r) => recUpdates.get(r.id) ?? r),
    jobs: ledger.jobs.map((j) => jobUpdates.get(j.id) ?? j),
  }
}

/* -------------------------------------------------------- export / import */

export function toCsv(recs: Rec[], jobs: Job[] = []): string {
  const q = (s: unknown) => '"' + String(s ?? '').replace(/"/g, '""') + '"'
  const rows: { date: string; line: string }[] = []
  for (const r of recs) {
    rows.push({
      date: r.date,
      line: [
        r.date,
        r.type === 'sale' ? 'Sale' : 'Expense',
        q(r.item),
        r.amount,
        r.type === 'sale' ? r.paid : '',
        owed(r),
        q(r.cust),
        q(r.cat),
      ].join(','),
    })
  }
  for (const j of jobs) {
    for (const p of j.payments) {
      rows.push({
        date: p.date,
        line: [
          p.date,
          'Job payment',
          q(`${j.title} (${p.kind})`),
          p.amount,
          p.amount,
          '',
          q(j.customer),
          '"Job"',
        ].join(','),
      })
    }
    for (const e of j.expenses) {
      rows.push({
        date: e.date,
        line: [
          e.date,
          'Job expense',
          q(`${j.title}: ${e.item}`),
          e.amount,
          '',
          '',
          q(j.customer),
          '"Job"',
        ].join(','),
      })
    }
  }
  const lines = ['Date,Type,Item,Amount,Paid,Owed,Customer,Category']
  rows
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((row) => lines.push(row.line))
  return lines.join('\n')
}

export function emptyLedger(): Ledger {
  return { biz: '', recs: [], jobs: [] }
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

function normalizeJob(value: unknown): Job | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const title = typeof v.title === 'string' ? v.title.trim() : ''
  const customer = typeof v.customer === 'string' ? v.customer.trim() : ''
  if (!title && !customer) return null
  const price = Number(v.price)
  const status =
    v.status === 'not_started' ||
    v.status === 'in_progress' ||
    v.status === 'delivered' ||
    v.status === 'fully_paid'
      ? v.status
      : 'not_started'
  const job: Job = {
    id: typeof v.id === 'string' && v.id ? v.id : uid(),
    title: title || 'Service job',
    customer: customer || 'Unnamed',
    dueDate: typeof v.dueDate === 'string' && v.dueDate ? v.dueDate : today(),
    price: Number.isFinite(price) && price > 0 ? price : 0,
    status,
    createdDate:
      typeof v.createdDate === 'string' && v.createdDate
        ? v.createdDate
        : today(),
    payments: Array.isArray(v.payments)
      ? v.payments
          .map((p) => {
            const pay = p as Record<string, unknown>
            const amount = Number(pay.amount)
            if (!(amount > 0)) return null
            const kind =
              pay.kind === 'deposit' ||
              pay.kind === 'part' ||
              pay.kind === 'final'
                ? pay.kind
                : 'part'
            return {
              id: typeof pay.id === 'string' && pay.id ? pay.id : uid(),
              date: typeof pay.date === 'string' ? pay.date : today(),
              amount,
              kind,
            }
          })
          .filter((p): p is JobPayment => p !== null)
      : [],
    expenses: Array.isArray(v.expenses)
      ? v.expenses
          .map((e) => {
            const exp = e as Record<string, unknown>
            const amount = Number(exp.amount)
            if (!(amount > 0)) return null
            return {
              id: typeof exp.id === 'string' && exp.id ? exp.id : uid(),
              date: typeof exp.date === 'string' ? exp.date : today(),
              amount,
              item: typeof exp.item === 'string' ? exp.item : '',
            }
          })
          .filter((e): e is JobExpense => e !== null)
      : [],
  }
  if (typeof v.phone === 'string' && v.phone.trim()) job.phone = v.phone.trim()
  return job
}

export function normalizeLedger(value: unknown): Ledger {
  if (!value || typeof value !== 'object') return emptyLedger()
  const v = value as Record<string, unknown>
  const recs = Array.isArray(v.recs)
    ? v.recs.map(normalizeRec).filter((r): r is Rec => r !== null)
    : []
  const jobs = Array.isArray(v.jobs)
    ? v.jobs.map(normalizeJob).filter((j): j is Job => j !== null)
    : []
  const bizType =
    v.bizType === 'goods' || v.bizType === 'services' || v.bizType === 'both'
      ? v.bizType
      : undefined
  const ledger: Ledger = {
    biz: typeof v.biz === 'string' ? v.biz : '',
    recs,
    jobs,
  }
  if (bizType) ledger.bizType = bizType
  return ledger
}

export function downloadText(
  filename: string,
  text: string,
  mime: string,
): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadCsv(recs: Rec[], jobs: Job[] = []): void {
  downloadText(`ojabook-${today()}.csv`, toCsv(recs, jobs), 'text/csv')
}

export function downloadBackup(ledger: Ledger): void {
  downloadText(
    `ojabook-backup-${today()}.json`,
    JSON.stringify(ledger),
    'application/json',
  )
}

export function readBackupFile(file: File): Promise<Ledger> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        resolve(parseBackup(String(reader.result)))
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Invalid backup'))
      }
    }
    reader.onerror = () => reject(new Error('Could not read that file.'))
    reader.readAsText(file)
  })
}

/* ------------------------------------------------------------- local store */

interface Snapshot {
  ledger: Ledger
  ready: boolean
  /** True when the last write failed (e.g. storage full). */
  storageError: boolean
}

const SERVER_SNAPSHOT: Snapshot = {
  ledger: emptyLedger(),
  ready: false,
  storageError: false,
}

let snapshot: Snapshot = SERVER_SNAPSHOT
const listeners = new Set<() => void>()
let hydrated = false

function emit(): void {
  for (const listener of listeners) listener()
}

function readStorage(): { ledger: Ledger; storageError: boolean } {
  if (typeof window === 'undefined') {
    return { ledger: emptyLedger(), storageError: false }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ledger: emptyLedger(), storageError: false }
    return { ledger: normalizeLedger(JSON.parse(raw)), storageError: false }
  } catch {
    // Corrupt JSON: start clean rather than crash.
    return { ledger: emptyLedger(), storageError: false }
  }
}

function writeStorage(ledger: Ledger): boolean {
  if (typeof window === 'undefined') return true
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger))
    return true
  } catch {
    return false
  }
}

function hydrate(): void {
  if (hydrated) return
  hydrated = true
  const { ledger, storageError } = readStorage()
  snapshot = { ledger, ready: true, storageError }
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  hydrate()
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): Snapshot {
  return snapshot
}

function getServerSnapshot(): Snapshot {
  return SERVER_SNAPSHOT
}

function commit(next: Ledger): void {
  const ok = writeStorage(next)
  snapshot = { ledger: next, ready: snapshot.ready, storageError: !ok }
  emit()
}

/* ------------------------------------------------------------------ hooks */

export interface LedgerStore extends Snapshot {
  addRecord: (rec: Rec) => void
  updateRecord: (rec: Rec) => void
  deleteRecord: (id: string) => void
  setBiz: (biz: string) => void
  setBizType: (bizType: BizType) => void
  payDebt: (name: string, amount: number) => void
  replaceAll: (ledger: Ledger) => void
  addJob: (job: Job) => void
  updateJob: (job: Job) => void
  deleteJob: (id: string) => void
}

export function useLedger(): LedgerStore {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  return {
    ledger: snap.ledger,
    ready: snap.ready,
    storageError: snap.storageError,
    addRecord: (rec) =>
      commit({ ...snapshot.ledger, recs: [...snapshot.ledger.recs, rec] }),
    updateRecord: (rec) =>
      commit({
        ...snapshot.ledger,
        recs: snapshot.ledger.recs.map((r) => (r.id === rec.id ? rec : r)),
      }),
    deleteRecord: (id) =>
      commit({
        ...snapshot.ledger,
        recs: snapshot.ledger.recs.filter((r) => r.id !== id),
      }),
    setBiz: (biz) => commit({ ...snapshot.ledger, biz }),
    setBizType: (bizType) => commit({ ...snapshot.ledger, bizType }),
    payDebt: (name, amount) =>
      commit(allocatePaymentAcross(snapshot.ledger, name, amount)),
    replaceAll: (ledger) => commit(normalizeLedger(ledger)),
    addJob: (job) =>
      commit({ ...snapshot.ledger, jobs: [...snapshot.ledger.jobs, job] }),
    updateJob: (job) =>
      commit({
        ...snapshot.ledger,
        jobs: snapshot.ledger.jobs.map((j) => (j.id === job.id ? job : j)),
      }),
    deleteJob: (id) =>
      commit({
        ...snapshot.ledger,
        jobs: snapshot.ledger.jobs.filter((j) => j.id !== id),
      }),
  }
}
