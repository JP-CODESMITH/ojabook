import { useState } from 'react'
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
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
  type Job,
  type JobStatus,
  type PaymentKind,
} from '../lib/ledger'
import { useLedger } from '../lib/store'
import { colors, radius, space, tap, type } from '../theme'
import AppButton from './AppButton'
import Card from './Card'
import ChoiceGroup from './ChoiceGroup'
import Screen from './Screen'

const STAGES: readonly { value: JobStatus; label: string }[] = [
  { value: 'not_started', label: JOB_STATUS_LABELS.not_started },
  { value: 'in_progress', label: JOB_STATUS_LABELS.in_progress },
  { value: 'delivered', label: JOB_STATUS_LABELS.delivered },
]

type ViewState =
  | { mode: 'list' }
  | { mode: 'detail'; id: string }
  | { mode: 'form'; id?: string }

export default function JobsPanel() {
  const { ledger, addJob, updateJob, deleteJob } = useLedger()
  const [view, setView] = useState<ViewState>({ mode: 'list' })

  if (!jobsEnabled(ledger)) {
    return (
      <Screen>
        <Card title="Jobs is off">
          <Text style={styles.hint}>
            Jobs is shown for service businesses. Change your business type in
            History if you offer services or both.
          </Text>
        </Card>
      </Screen>
    )
  }

  if (view.mode === 'form') {
    const job = view.id ? ledger.jobs.find((j) => j.id === view.id) : undefined
    return (
      <Screen>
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
      </Screen>
    )
  }

  if (view.mode === 'detail') {
    const job = ledger.jobs.find((j) => j.id === view.id)
    if (!job) {
      return (
        <Screen>
          <Card title="Job not found">
            <AppButton
              label="Back to jobs"
              variant="secondary"
              onPress={() => setView({ mode: 'list' })}
            />
          </Card>
        </Screen>
      )
    }
    return (
      <Screen>
        <JobDetail
          job={job}
          onBack={() => setView({ mode: 'list' })}
          onEdit={() => setView({ mode: 'form', id: job.id })}
          onDelete={() => {
            Alert.alert(
              'Delete this job?',
              'Its payments and expenses will also be deleted.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    deleteJob(job.id)
                    setView({ mode: 'list' })
                  },
                },
              ],
            )
          }}
          onUpdate={updateJob}
        />
      </Screen>
    )
  }

  return (
    <Screen>
      <JobList
        onOpen={(id) => setView({ mode: 'detail', id })}
        onAdd={() => setView({ mode: 'form' })}
      />
    </Screen>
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
      <Card title="Jobs">
        <AppButton label="New job" onPress={onAdd} />
        <View style={styles.stats}>
          <Stat label="Active jobs" value={String(active.length)} />
          <Stat
            label="Overdue"
            value={String(overdue)}
            tone={overdue ? 'neg' : 'plain'}
          />
          <Stat label="Outstanding" value={naira(outstanding)} tone="warn" />
        </View>
      </Card>

      <Card title="Find a job">
        <TextInput
          style={styles.input}
          placeholder="Customer, job or phone"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel="Search jobs by customer, job or phone"
          autoComplete="off"
          autoCorrect={false}
          value={query}
          onChangeText={setQuery}
        />
        <View style={styles.filterRow}>
          <ChoiceGroup
            label="Filter jobs"
            options={[
              { value: 'active', label: 'Active' },
              { value: 'done', label: 'Done' },
              { value: 'all', label: 'All' },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </View>

        {jobs.length ? (
          <View style={styles.list}>
            {jobs.map((job) => {
              const status = jobStatus(job)
              const overdueJob =
                job.dueDate < today() &&
                status !== 'fully_paid' &&
                status !== 'delivered'
              return (
                <Pressable
                  key={job.id}
                  onPress={() => onOpen(job.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${job.title} for ${job.customer}, ${JOB_STATUS_LABELS[status]}, due ${job.dueDate}`}
                  style={({ pressed }) => [
                    styles.jobCard,
                    pressed && styles.jobCardPressed,
                  ]}
                >
                  <View style={styles.jobMain}>
                    <Text style={styles.jobTitle}>{job.title}</Text>
                    <Text style={styles.meta}>
                      {job.customer}
                      {job.phone ? ` · ${job.phone}` : ''}
                    </Text>
                    <Text style={[styles.meta, overdueJob && styles.neg]}>
                      {overdueJob ? 'Overdue · ' : 'Due '}
                      {job.dueDate}
                    </Text>
                  </View>
                  <View style={styles.jobSide}>
                    <View
                      style={[
                        styles.badge,
                        status === 'fully_paid' && styles.badgePaid,
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          status === 'fully_paid' && styles.badgePaidText,
                        ]}
                      >
                        {JOB_STATUS_LABELS[status]}
                      </Text>
                    </View>
                    <Text style={styles.jobPrice}>{naira(job.price)}</Text>
                    <Text style={styles.meta}>
                      {jobBalance(job) > 0
                        ? `Owes ${naira(jobBalance(job))}`
                        : 'Paid in full'}
                    </Text>
                  </View>
                </Pressable>
              )
            })}
          </View>
        ) : (
          <Text style={styles.empty}>
            {ledger.jobs.length
              ? 'No jobs match this filter.'
              : 'No jobs yet. Add your first service job.'}
          </Text>
        )}
      </Card>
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

  function submit() {
    const value = parseFloat(price)
    if (!title.trim()) return setError('Enter what the job is.')
    if (!customer.trim()) return setError('Enter the customer name.')
    if (!(value > 0)) return setError('Enter the agreed price.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      return setError('Enter the due date as YYYY-MM-DD.')
    }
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
    <Card title={job ? 'Edit job' : 'New job'}>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Field
        label="What is the job? (e.g. Agbada for wedding)"
        value={title}
        onChangeText={setTitle}
      />
      <Field label="Customer name" value={customer} onChangeText={setCustomer} />
      <Field
        label="Customer phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Field
        label="Due date (YYYY-MM-DD)"
        value={dueDate}
        onChangeText={setDueDate}
      />
      <Field
        label="Agreed price (naira)"
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
      />
      <Text style={styles.label}>Stage</Text>
      <ChoiceGroup
        label="Job stage"
        options={STAGES}
        value={status}
        onChange={setStatus}
      />
      <View style={styles.formActions}>
        <AppButton label={job ? 'Save changes' : 'Create job'} onPress={submit} />
        <AppButton label="Cancel" variant="secondary" onPress={onCancel} />
      </View>
    </Card>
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
  const profit = jobProfit(job)

  const [payAmount, setPayAmount] = useState('')
  const [payKind, setPayKind] = useState<PaymentKind>('deposit')
  const [payDate, setPayDate] = useState(today())
  const [payError, setPayError] = useState<string | null>(null)

  const [expItem, setExpItem] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [expDate, setExpDate] = useState(today())
  const [expError, setExpError] = useState<string | null>(null)

  function addPayment() {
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

  function addExpense() {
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
      <Card>
        <View style={styles.detailTop}>
          <AppButton label="Back" variant="secondary" onPress={onBack} />
          <View
            style={[
              styles.badge,
              status === 'fully_paid' && styles.badgePaid,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                status === 'fully_paid' && styles.badgePaidText,
              ]}
            >
              {JOB_STATUS_LABELS[status]}
            </Text>
          </View>
        </View>
        <Text style={styles.detailTitle}>{job.title}</Text>
        <Text style={styles.meta}>{job.customer}</Text>
        {job.phone ? (
          <Pressable
            onPress={() => void Linking.openURL(`tel:${job.phone}`)}
            accessibilityRole="link"
            accessibilityLabel={`Call ${job.customer} on ${job.phone}`}
          >
            <Text style={styles.link}>{job.phone}</Text>
          </Pressable>
        ) : null}
        <Text style={styles.meta}>Due {job.dueDate}</Text>

        {status !== 'fully_paid' ? (
          <View style={styles.filterRow}>
            <ChoiceGroup
              label="Job stage"
              options={STAGES}
              value={job.status === 'fully_paid' ? 'delivered' : job.status}
              onChange={(value) => onUpdate({ ...job, status: value })}
            />
          </View>
        ) : null}

        <View style={styles.stats}>
          <Stat label="Agreed" value={naira(job.price)} />
          <Stat label="Received" value={naira(paid)} tone="pos" />
          <Stat
            label="Balance"
            value={naira(balance)}
            tone={balance ? 'warn' : 'plain'}
          />
          <Stat
            label="Job profit"
            value={naira(profit)}
            tone={profit >= 0 ? 'pos' : 'neg'}
            sub={`Expenses ${naira(spent)}`}
          />
        </View>
        <View style={styles.formActions}>
          <AppButton label="Edit job" variant="secondary" onPress={onEdit} />
          <AppButton label="Delete" variant="danger" onPress={onDelete} />
        </View>
      </Card>

      <Card title="Payments received">
        {job.payments.length ? (
          [...job.payments]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((p) => (
              <View style={styles.row} key={p.id}>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle}>{naira(p.amount)}</Text>
                  <Text style={styles.meta}>
                    {PAYMENT_KINDS.find((k) => k.value === p.kind)?.label} ·{' '}
                    {p.date}
                  </Text>
                </View>
                <AppButton
                  label="Delete"
                  variant="inlineDanger"
                  accessibilityLabel={`Delete payment of ${naira(p.amount)}`}
                  onPress={() =>
                    onUpdate({
                      ...job,
                      payments: job.payments.filter((x) => x.id !== p.id),
                    })
                  }
                />
              </View>
            ))
        ) : (
          <Text style={styles.empty}>No payments recorded yet.</Text>
        )}

        <View style={styles.subform}>
          {payError ? (
            <Text style={styles.error} accessibilityRole="alert">
              {payError}
            </Text>
          ) : null}
          <Field
            label="Payment amount (naira)"
            value={payAmount}
            onChangeText={setPayAmount}
            keyboardType="decimal-pad"
          />
          <Text style={styles.label}>Payment type</Text>
          <ChoiceGroup
            label="Payment type"
            options={PAYMENT_KINDS}
            value={payKind}
            onChange={setPayKind}
          />
          <Field
            label="Date received (YYYY-MM-DD)"
            value={payDate}
            onChangeText={setPayDate}
          />
          <AppButton label="Add payment" onPress={addPayment} />
        </View>
      </Card>

      <Card title="Expenses for this job">
        {job.expenses.length ? (
          [...job.expenses]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((e) => (
              <View style={styles.row} key={e.id}>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle}>{e.item || 'Expense'}</Text>
                  <Text style={styles.meta}>{e.date}</Text>
                </View>
                <View style={styles.expenseRight}>
                  <Text style={[styles.rowTitle, styles.neg]}>
                    {naira(e.amount)}
                  </Text>
                  <AppButton
                    label="Delete"
                    variant="inlineDanger"
                    accessibilityLabel={`Delete expense ${e.item}`}
                    onPress={() =>
                      onUpdate({
                        ...job,
                        expenses: job.expenses.filter((x) => x.id !== e.id),
                      })
                    }
                  />
                </View>
              </View>
            ))
        ) : (
          <Text style={styles.empty}>No expenses recorded yet.</Text>
        )}

        <View style={styles.subform}>
          {expError ? (
            <Text style={styles.error} accessibilityRole="alert">
              {expError}
            </Text>
          ) : null}
          <Field
            label="What did you spend on?"
            value={expItem}
            onChangeText={setExpItem}
            placeholder="Fabric, thread, transport, materials"
          />
          <Field
            label="Amount (naira)"
            value={expAmount}
            onChangeText={setExpAmount}
            keyboardType="decimal-pad"
          />
          <Field
            label="Date (YYYY-MM-DD)"
            value={expDate}
            onChangeText={setExpDate}
          />
          <AppButton label="Add expense" onPress={addExpense} />
        </View>
      </Card>
    </>
  )
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType,
  placeholder,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
  keyboardType?: 'default' | 'phone-pad' | 'decimal-pad'
  placeholder?: string
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={colors.inkFaint}
        autoCorrect={false}
        accessibilityLabel={label}
      />
    </View>
  )
}

function Stat({
  label,
  value,
  sub,
  tone = 'plain',
}: {
  label: string
  value: string
  sub?: string
  tone?: 'plain' | 'pos' | 'neg' | 'warn'
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={[
          styles.statValue,
          tone === 'pos' && styles.pos,
          tone === 'neg' && styles.neg,
          tone === 'warn' && styles.warn,
        ]}
      >
        {value}
      </Text>
      {sub ? <Text style={styles.meta}>{sub}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  hint: {
    fontSize: type.label,
    color: colors.inkSoft,
    lineHeight: 20,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  stat: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    padding: space.md,
    gap: 2,
  },
  statLabel: {
    fontSize: type.small,
    color: colors.inkSoft,
  },
  statValue: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  pos: {
    color: colors.brand,
  },
  neg: {
    color: colors.clay,
  },
  warn: {
    color: colors.ochre,
  },
  input: {
    minHeight: tap,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontSize: type.body,
  },
  field: {
    marginBottom: 12,
    gap: 6,
  },
  label: {
    fontSize: type.label,
    fontWeight: '700',
    color: colors.inkSoft,
    marginBottom: 6,
  },
  filterRow: {
    marginTop: 10,
  },
  list: {
    marginTop: 12,
    gap: 8,
  },
  jobCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
  },
  jobCardPressed: {
    backgroundColor: colors.paperSunken,
  },
  jobMain: {
    flex: 1,
    gap: 2,
  },
  jobTitle: {
    fontSize: type.body,
    fontWeight: '800',
    color: colors.ink,
  },
  meta: {
    fontSize: type.small,
    color: colors.inkSoft,
  },
  jobSide: {
    alignItems: 'flex-end',
    gap: 3,
    flexShrink: 1,
  },
  jobPrice: {
    fontSize: type.label,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: colors.ochreTint,
  },
  badgePaid: {
    backgroundColor: colors.brandTint,
  },
  badgeText: {
    fontSize: type.tiny,
    fontWeight: '800',
    color: colors.ochre,
  },
  badgePaidText: {
    color: colors.brandDeep,
  },
  empty: {
    color: colors.inkSoft,
    textAlign: 'center',
    paddingVertical: 18,
    fontSize: type.label,
  },
  error: {
    marginBottom: 10,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.clayTint,
    color: colors.clay,
    fontSize: type.label,
    fontWeight: '600',
  },
  formActions: {
    gap: 8,
    marginTop: 12,
  },
  detailTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  detailTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  link: {
    fontSize: type.label,
    fontWeight: '700',
    color: colors.brand,
    marginTop: 2,
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowMain: {
    flex: 1,
    gap: 2,
  },
  expenseRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  rowTitle: {
    fontSize: type.body,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  subform: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
})
