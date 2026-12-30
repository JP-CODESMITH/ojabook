import { useState, type FormEvent } from 'react'
import {
  JOB_STATUS_LABELS,
  PAYMENT_KINDS,
  jobBalance,
  jobPaid,
  jobProfit,
  jobSpent,
  jobStatus,
  jobsEnabled,
  naira,
  today,
  uid,
  useLedger,
  type Job,
  type JobStatus,
  type PaymentKind,
} from '../../lib/store'

type View =
  | { mode: 'list' }
  | { mode: 'detail'; id: string }
  | { mode: 'form'; id?: string }

const STAGES: JobStatus[] = ['not_started', 'in_progress', 'delivered']

export default function JobsPanel() {
  const { ledger, addJob, updateJob, deleteJob } = useLedger()
  const [view, setView] = useState<View>({ mode: 'list' })

  if (!jobsEnabled(ledger)) {
    return (
      <div className="card">
        <span className="card-title">Jobs is off</span>
        <p className="hint">
          Jobs is shown for service businesses. Change your business type in
          History if you offer services or both.
        </p>
      </div>
    )
  }

  if (view.mode === 'form') {
    const job = view.id ? ledger.jobs.find((j) => j.id === view.id) : undefined
    return (
      <JobForm
        key={view.id ?? 'new'}
        job={job}
        onCancel={() =>
          setView(job ? { mode: 'detail', id: job.id } : { mode: 'list' })
        }
        onSubmit={(next) => {
          if (job) updateJob(next)
          else addJob(next)
          setView({ mode: 'detail', id: next.id })
        }}
      />
    )
  }

  if (view.mode === 'detail') {
    const job = ledger.jobs.find((j) => j.id === view.id)
    if (!job) {
      return (
        <div className="card">
          <span className="card-title">Job not found</span>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => setView({ mode: 'list' })}
          >
            Back to jobs
          </button>
        </div>
      )
    }
    return (
      <JobDetail
        job={job}
        onBack={() => setView({ mode: 'list' })}
        onEdit={() => setView({ mode: 'form', id: job.id })}
        onDelete={() => {
          if (confirm('Delete this job and its payments and expenses?')) {
            deleteJob(job.id)
            setView({ mode: 'list' })
          }
        }}
        onUpdate={updateJob}
      />
    )
  }

  return (
    <JobList
      onOpen={(id) => setView({ mode: 'detail', id })}
      onAdd={() => setView({ mode: 'form' })}
    />
  )
}

function JobList({
  onOpen,
  onAdd,
}: {
  onOpen: (id: string) => void
  onAdd: () => void
}) {
  const { ledger } = useLedger()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'active' | 'done' | 'all'>('active')
  const needle = query.trim().toLowerCase()

  const active = ledger.jobs.filter((j) => {
    const s = jobStatus(j)
    return s === 'not_started' || s === 'in_progress'
  })
  const outstanding = ledger.jobs.reduce((a, j) => a + jobBalance(j), 0)
  const overdue = active.filter((j) => j.dueDate < today()).length

  const jobs = [...ledger.jobs]
    .filter((j) => {
      const s = jobStatus(j)
      if (filter === 'active') return s === 'not_started' || s === 'in_progress'
      if (filter === 'done') return s === 'delivered' || s === 'fully_paid'
      return true
    })
    .filter((j) => {
      if (!needle) return true
      return (
        j.title.toLowerCase().includes(needle) ||
        j.customer.toLowerCase().includes(needle) ||
        (j.phone ?? '').toLowerCase().includes(needle)
      )
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return (
    <>
      <div className="card">
        <div className="jobs-head">
          <span className="card-title">Jobs</span>
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            New job
          </button>
        </div>
        <div className="stat-grid">
          <div className="stat">
            <small>Active jobs</small>
            <b>{active.length}</b>
          </div>
          <div className="stat">
            <small>Overdue</small>
            <b className={overdue ? 'neg' : undefined}>{overdue}</b>
          </div>
          <div className="stat">
            <small>Outstanding</small>
            <b className="warn">{naira(outstanding)}</b>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="field">
          <label htmlFor="job-search">Search jobs</label>
          <input
            id="job-search"
            className="input"
            type="search"
            placeholder="Customer, job or phone"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="seg" role="group" aria-label="Filter jobs">
          {(['active', 'done', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === 'active' ? 'Active' : f === 'done' ? 'Done' : 'All'}
            </button>
          ))}
        </div>

        {jobs.length ? (
          <div className="job-list">
            {jobs.map((job) => {
              const status = jobStatus(job)
              const overdueJob = job.dueDate < today() && status !== 'fully_paid' && status !== 'delivered'
              return (
                <button
                  type="button"
                  className="job-card"
                  key={job.id}
                  onClick={() => onOpen(job.id)}
                >
                  <span className="job-card-main">
                    <b>{job.title}</b>
                    <small>
                      {job.customer}
                      {job.phone ? ` · ${job.phone}` : ''} · Due {job.dueDate}
                    </small>
                  </span>
                  <span className="job-card-side">
                    <span className={`pill${status === 'fully_paid' ? '' : ' credit'}`}>
                      {JOB_STATUS_LABELS[status]}
                    </span>
                    <small className={overdueJob ? 'neg' : undefined}>
                      {overdueJob ? 'Overdue · ' : ''}
                      {naira(job.price)}
                    </small>
                    <small>
                      {jobBalance(job) > 0
                        ? `Owes ${naira(jobBalance(job))}`
                        : 'Paid in full'}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="empty">
            {ledger.jobs.length
              ? 'No jobs match this filter.'
              : 'No jobs yet. Add your first service job.'}
          </div>
        )}
      </div>
    </>
  )
}

function JobForm({
  job,
  onSubmit,
  onCancel,
}: {
  job?: Job
  onSubmit: (job: Job) => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState(job?.title ?? '')
  const [customer, setCustomer] = useState(job?.customer ?? '')
  const [phone, setPhone] = useState(job?.phone ?? '')
  const [dueDate, setDueDate] = useState(job?.dueDate ?? today())
  const [price, setPrice] = useState(job ? String(job.price) : '')
  const [status, setStatus] = useState<JobStatus>(
    job ? (job.status === 'fully_paid' ? 'delivered' : job.status) : 'not_started',
  )
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const value = parseFloat(price)
    if (!title.trim()) return setError('Enter what the job is.')
    if (!customer.trim()) return setError('Enter the customer name.')
    if (!(value > 0)) return setError('Enter the agreed price.')
    if (!dueDate) return setError('Choose a due date.')
    const next: Job = {
      id: job?.id ?? uid(),
      title: title.trim(),
      customer: customer.trim(),
      dueDate,
      price: value,
      status,
      createdDate: job?.createdDate ?? today(),
      payments: job?.payments ?? [],
      expenses: job?.expenses ?? [],
    }
    if (phone.trim()) next.phone = phone.trim()
    onSubmit(next)
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <span className="card-title">{job ? 'Edit job' : 'New job'}</span>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="field">
        <label htmlFor="job-title">What is the job? (e.g. Agbada for wedding)</label>
        <input
          id="job-title"
          className="input"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="job-customer">Customer name</label>
        <input
          id="job-customer"
          className="input"
          required
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="job-phone">Customer phone (optional)</label>
        <input
          id="job-phone"
          className="input"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="job-due">Due date</label>
        <input
          id="job-due"
          className="input"
          type="date"
          required
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="job-price">Agreed price ({'\u20a6'})</label>
        <input
          id="job-price"
          className="input"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          required
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="job-status">Stage</label>
        <select
          id="job-status"
          className="select"
          value={status}
          onChange={(e) => setStatus(e.target.value as JobStatus)}
        >
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {JOB_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          {job ? 'Save changes' : 'Create job'}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

function JobDetail({
  job,
  onBack,
  onEdit,
  onDelete,
  onUpdate,
}: {
  job: Job
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
  onUpdate: (job: Job) => void
}) {
  const status = jobStatus(job)
  const paid = jobPaid(job)
  const spent = jobSpent(job)
  const balance = jobBalance(job)

  const [payAmount, setPayAmount] = useState('')
  const [payKind, setPayKind] = useState<PaymentKind>('deposit')
  const [payDate, setPayDate] = useState(today())
  const [payError, setPayError] = useState<string | null>(null)

  const [expItem, setExpItem] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [expDate, setExpDate] = useState(today())
  const [expError, setExpError] = useState<string | null>(null)

  function addPayment(e: FormEvent) {
    e.preventDefault()
    const amount = parseFloat(payAmount)
    if (!(amount > 0)) return setPayError('Enter a payment amount.')
    onUpdate({
      ...job,
      payments: [
        ...job.payments,
        { id: uid(), date: payDate || today(), amount, kind: payKind },
      ],
    })
    setPayAmount('')
    setPayError(null)
  }

  function addExpense(e: FormEvent) {
    e.preventDefault()
    const amount = parseFloat(expAmount)
    if (!expItem.trim()) return setExpError('What was the expense for?')
    if (!(amount > 0)) return setExpError('Enter the expense amount.')
    onUpdate({
      ...job,
      expenses: [
        ...job.expenses,
        { id: uid(), date: expDate || today(), amount, item: expItem.trim() },
      ],
    })
    setExpItem('')
    setExpAmount('')
    setExpError(null)
  }

  return (
    <>
      <div className="card">
        <div className="jobs-head">
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            Back
          </button>
          <span className={`pill${status === 'fully_paid' ? '' : ' credit'}`}>
            {JOB_STATUS_LABELS[status]}
          </span>
        </div>
        <h2 className="job-title">{job.title}</h2>
        <p className="job-meta">
          {job.customer}
          {job.phone ? (
            <>
              {' · '}
              <a href={`tel:${job.phone}`}>{job.phone}</a>
            </>
          ) : null}
        </p>
        <p className="job-meta">Due {job.dueDate}</p>

        {status !== 'fully_paid' ? (
          <div className="seg" role="group" aria-label="Job stage">
            {STAGES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={job.status === s}
                onClick={() => onUpdate({ ...job, status: s })}
              >
                {JOB_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        ) : null}

        <div className="stat-grid">
          <div className="stat">
            <small>Agreed</small>
            <b>{naira(job.price)}</b>
          </div>
          <div className="stat">
            <small>Received</small>
            <b className="pos">{naira(paid)}</b>
          </div>
          <div className="stat">
            <small>Balance</small>
            <b className={balance ? 'warn' : undefined}>{naira(balance)}</b>
          </div>
          <div className="stat">
            <small>Job profit</small>
            <b className={jobProfit(job) >= 0 ? 'pos' : 'neg'}>
              {naira(jobProfit(job))}
            </b>
            <span className="stat-sub">Expenses {naira(spent)}</span>
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onEdit}>
            Edit job
          </button>
          <button type="button" className="btn btn-danger" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>

      <div className="card">
        <span className="card-title">Payments received</span>
        {job.payments.length ? (
          <div>
            {[...job.payments]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((p) => (
                <div className="row" key={p.id}>
                  <div className="l">
                    <b>{naira(p.amount)}</b>
                    <small>
                      {PAYMENT_KINDS.find((k) => k.value === p.kind)?.label} ·{' '}
                      {p.date}
                    </small>
                  </div>
                  <div className="r">
                    <button
                      type="button"
                      className="btn-inline danger"
                      onClick={() =>
                        onUpdate({
                          ...job,
                          payments: job.payments.filter((x) => x.id !== p.id),
                        })
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="empty">No payments recorded yet.</div>
        )}

        <form className="subform" onSubmit={addPayment}>
          {payError ? (
            <p className="form-error" role="alert">
              {payError}
            </p>
          ) : null}
          <div className="field">
            <label htmlFor="pay-amount">Payment amount ({'\u20a6'})</label>
            <input
              id="pay-amount"
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="pay-kind">Type</label>
            <select
              id="pay-kind"
              className="select"
              value={payKind}
              onChange={(e) => setPayKind(e.target.value as PaymentKind)}
            >
              {PAYMENT_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pay-date">Date received</label>
            <input
              id="pay-date"
              className="input"
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            Add payment
          </button>
        </form>
      </div>

      <div className="card">
        <span className="card-title">Expenses for this job</span>
        {job.expenses.length ? (
          <div>
            {[...job.expenses]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((e) => (
                <div className="row" key={e.id}>
                  <div className="l">
                    <b>{e.item || 'Expense'}</b>
                    <small>{e.date}</small>
                  </div>
                  <div className="r">
                    <span className="amt neg">{naira(e.amount)}</span>
                    <br />
                    <button
                      type="button"
                      className="btn-inline danger"
                      onClick={() =>
                        onUpdate({
                          ...job,
                          expenses: job.expenses.filter((x) => x.id !== e.id),
                        })
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="empty">No expenses recorded yet.</div>
        )}

        <form className="subform" onSubmit={addExpense}>
          {expError ? (
            <p className="form-error" role="alert">
              {expError}
            </p>
          ) : null}
          <div className="field">
            <label htmlFor="exp-item">What did you spend on?</label>
            <input
              id="exp-item"
              className="input"
              placeholder="Fabric, thread, transport, materials"
              value={expItem}
              onChange={(e) => setExpItem(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="exp-amount">Amount ({'\u20a6'})</label>
            <input
              id="exp-amount"
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="exp-date">Date</label>
            <input
              id="exp-date"
              className="input"
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            Add expense
          </button>
        </form>
      </div>
    </>
  )
}
