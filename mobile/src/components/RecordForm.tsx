import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker'
import { useState, type ReactNode } from 'react'
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import {
  CATEGORIES,
  today,
  uid,
  type Rec,
  type RecType,
} from '../lib/ledger'
import { useLedger } from '../lib/store'
import { colors, radius, tap, type } from '../theme'
import AppButton from './AppButton'
import ChoiceGroup from './ChoiceGroup'

type PayMode = 'paid' | 'credit' | 'part'

interface Props {
  initial?: Rec
  title?: string
  submitLabel?: string
  onSubmit: (rec: Rec) => void
  onCancel?: () => void
}

const PAY_OPTIONS: readonly { value: PayMode; label: string }[] = [
  { value: 'paid', label: 'Paid in full' },
  { value: 'credit', label: 'On credit' },
  { value: 'part', label: 'Part payment' },
]

const TYPE_OPTIONS: readonly { value: RecType; label: string }[] = [
  { value: 'sale', label: 'Sale' },
  { value: 'exp', label: 'Expense' },
]

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }))

function payModeFor(rec?: Rec): PayMode {
  if (!rec || rec.type !== 'sale') return 'paid'
  if (rec.paid <= 0) return 'credit'
  if (rec.paid >= rec.amount) return 'paid'
  return 'part'
}

function ymd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseDate(value: string): Date {
  const d = new Date(value + 'T00:00:00')
  return Number.isNaN(d.getTime()) ? new Date() : d
}

function formatDate(value: string): string {
  return parseDate(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

interface Errors {
  item?: string
  amount?: string
  paidNow?: string
  cust?: string
  date?: string
}

export default function RecordForm({
  initial,
  title = 'New record',
  submitLabel = 'Save',
  onSubmit,
  onCancel,
}: Props) {
  const { ledger } = useLedger()

  const [mode, setMode] = useState<RecType>(initial?.type ?? 'sale')
  const [item, setItem] = useState(initial?.item ?? '')
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [pay, setPay] = useState<PayMode>(() => payModeFor(initial))
  const [paidNow, setPaidNow] = useState(
    initial?.type === 'sale' ? String(initial.paid) : '',
  )
  const [cust, setCust] = useState(initial?.cust ?? '')
  const [cat, setCat] = useState<string>(
    initial?.cat && (CATEGORIES as readonly string[]).includes(initial.cat)
      ? initial.cat
      : CATEGORIES[0],
  )
  const [date, setDate] = useState(initial?.date ?? today())
  const [showDate, setShowDate] = useState(false)
  const [focused, setFocused] = useState<string | null>(null)
  const [errors, setErrors] = useState<Errors>({})

  const itemSuggestions = [...new Set(ledger.recs.map((r) => r.item))].slice(
    0,
    6,
  )
  const custSuggestions = [
    ...new Set(ledger.recs.map((r) => r.cust).filter((c): c is string => !!c)),
  ].slice(0, 6)

  const showCust = mode === 'sale' && (pay !== 'paid' || !!initial?.cust)

  function clearError(key: keyof Errors) {
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  function handleSubmit() {
    const next: Errors = {}
    const trimmedItem = item.trim()
    const value = parseFloat(amount)

    if (!trimmedItem) next.item = 'Enter what was sold or spent on.'
    if (!(value > 0)) next.amount = 'Enter an amount greater than zero.'

    let paidValue = value
    if (mode === 'sale') {
      if (pay !== 'paid' && !cust.trim()) {
        next.cust = 'Enter the customer name so you can track the debt.'
      }
      if (pay === 'part') {
        const part = parseFloat(paidNow)
        if (!(part >= 0)) {
          next.paidNow = 'Enter how much has been paid.'
        } else if (part > value) {
          next.paidNow = 'The part payment cannot be more than the amount.'
        } else {
          paidValue = part
        }
      } else {
        paidValue = pay === 'paid' ? value : 0
      }
    }
    if (!date) next.date = 'Choose a date.'

    setErrors(next)
    if (Object.keys(next).length > 0) return

    const rec: Rec = {
      id: initial?.id ?? uid(),
      type: mode,
      date,
      item: trimmedItem,
      amount: value,
      paid: mode === 'sale' ? paidValue : value,
    }

    if (mode === 'sale') {
      const name = cust.trim()
      if (name) rec.cust = name
      if (initial?.type === 'sale' && initial.payments?.length) {
        rec.payments = initial.payments
      }
    } else {
      rec.cat = cat
    }

    onSubmit(rec)
  }

  function onDateChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS !== 'ios' || event.type === 'dismissed') {
      setShowDate(false)
    }
    if (event.type === 'set' && selected) {
      setDate(ymd(selected))
      clearError('date')
    }
  }

  return (
    <View style={styles.form}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>

      <Field label="Type">
        <ChoiceGroup
          label="Record type"
          options={TYPE_OPTIONS}
          value={mode}
          tone={mode === 'exp' ? 'clay' : 'brand'}
          onChange={(next) => {
            setMode(next)
            setErrors({})
          }}
        />
      </Field>

      <Field
        label={
          mode === 'sale'
            ? 'Item sold (e.g. tomatoes, 2 bags rice)'
            : 'What did you spend on?'
        }
        error={errors.item}
      >
        <TextInput
          style={[
            styles.input,
            focused === 'item' && styles.inputFocused,
            errors.item ? styles.inputError : null,
          ]}
          placeholder={mode === 'sale' ? 'e.g. 2 bags rice' : 'e.g. transport'}
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel={
            mode === 'sale'
              ? 'Item sold (e.g. tomatoes, 2 bags rice)'
              : 'What did you spend on?'
          }
          autoComplete="off"
          autoCorrect={false}
          value={item}
          onChangeText={(text) => {
            setItem(text)
            clearError('item')
          }}
          onFocus={() => setFocused('item')}
          onBlur={() => setFocused(null)}
        />
        {itemSuggestions.length > 0 && !item ? (
          <SuggestionRow
            label="Recent items"
            options={itemSuggestions}
            onPick={(value) => {
              setItem(value)
              clearError('item')
            }}
          />
        ) : null}
      </Field>

      <Field label={`Amount (\u20a6)`} error={errors.amount}>
        <TextInput
          style={[
            styles.input,
            styles.numeric,
            focused === 'amount' && styles.inputFocused,
            errors.amount ? styles.inputError : null,
          ]}
          placeholder="0"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel="Amount in naira"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={(text) => {
            setAmount(text)
            clearError('amount')
          }}
          onFocus={() => setFocused('amount')}
          onBlur={() => setFocused(null)}
        />
      </Field>

      {mode === 'sale' ? (
        <>
          <Field label="Payment">
            <ChoiceGroup
              label="Payment"
              options={PAY_OPTIONS}
              value={pay}
              onChange={setPay}
            />
          </Field>

          {pay === 'part' ? (
            <Field
              label={`${initial ? 'Amount paid so far' : 'Amount paid now'} (\u20a6)`}
              error={errors.paidNow}
            >
              <TextInput
                style={[
                  styles.input,
                  styles.numeric,
                  focused === 'paidNow' && styles.inputFocused,
                  errors.paidNow ? styles.inputError : null,
                ]}
                placeholder="0"
                placeholderTextColor={colors.inkFaint}
                accessibilityLabel={
                  initial ? 'Amount paid so far in naira' : 'Amount paid now in naira'
                }
                keyboardType="decimal-pad"
                value={paidNow}
                onChangeText={(text) => {
                  setPaidNow(text)
                  clearError('paidNow')
                }}
                onFocus={() => setFocused('paidNow')}
                onBlur={() => setFocused(null)}
              />
            </Field>
          ) : null}

          {showCust ? (
            <Field
              label={`Customer name${pay === 'paid' ? ' (optional)' : ''}`}
              error={errors.cust}
            >
              <TextInput
                style={[
                  styles.input,
                  focused === 'cust' && styles.inputFocused,
                  errors.cust ? styles.inputError : null,
                ]}
                placeholder="e.g. Ada"
                placeholderTextColor={colors.inkFaint}
                accessibilityLabel={
                  pay === 'paid' ? 'Customer name, optional' : 'Customer name'
                }
                autoComplete="off"
                autoCorrect={false}
                value={cust}
                onChangeText={(text) => {
                  setCust(text)
                  clearError('cust')
                }}
                onFocus={() => setFocused('cust')}
                onBlur={() => setFocused(null)}
              />
              {custSuggestions.length > 0 && !cust ? (
                <SuggestionRow
                  label="Repeat customer"
                  options={custSuggestions}
                  onPick={(value) => {
                    setCust(value)
                    clearError('cust')
                  }}
                />
              ) : null}
            </Field>
          ) : null}
        </>
      ) : (
        <Field label="Category">
          <ChoiceGroup
            label="Category"
            options={CATEGORY_OPTIONS}
            value={cat}
            onChange={setCat}
          />
        </Field>
      )}

      <Field label="Date" error={errors.date}>
        <Pressable
          onPress={() => setShowDate((open) => !open)}
          accessibilityRole="button"
          accessibilityLabel={`Date, ${formatDate(date)}. Change date`}
          style={({ pressed }) => [
            styles.input,
            styles.dateButton,
            pressed && styles.dateButtonPressed,
          ]}
        >
          <Text style={styles.dateText}>{formatDate(date)}</Text>
          <Text style={styles.dateHint}>
            {showDate ? 'Close calendar' : 'Change'}
          </Text>
        </Pressable>
        {showDate ? (
          <View style={styles.pickerWrap}>
            <DateTimePicker
              value={parseDate(date)}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={onDateChange}
            />
            {Platform.OS === 'ios' ? (
              <AppButton
                label="Done"
                variant="secondary"
                onPress={() => setShowDate(false)}
              />
            ) : null}
          </View>
        ) : null}
      </Field>

      <View style={styles.actions}>
        <AppButton label={submitLabel} onPress={handleSubmit} />
        {onCancel ? (
          <AppButton
            label="Cancel"
            variant="secondary"
            onPress={onCancel}
            style={styles.secondaryAction}
          />
        ) : null}
      </View>
    </View>
  )
}

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  )
}

function SuggestionRow({
  label,
  options,
  onPick,
}: {
  label: string
  options: string[]
  onPick: (value: string) => void
}) {
  return (
    <View style={styles.suggestions}>
      <Text style={styles.suggestionLabel}>{label}</Text>
      <View style={styles.suggestionChips}>
        {options.map((option) => (
          <Pressable
            key={option}
            onPress={() => onPick(option)}
            accessibilityRole="button"
            accessibilityLabel={`Use ${option}`}
            style={({ pressed }) => [
              styles.suggestionChip,
              pressed && styles.suggestionChipPressed,
            ]}
          >
            <Text style={styles.suggestionText} numberOfLines={1}>
              {option}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  form: {
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  field: {
    marginTop: 14,
  },
  label: {
    fontSize: type.label,
    fontWeight: '700',
    color: colors.inkSoft,
    marginBottom: 6,
  },
  input: {
    width: '100%',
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
  numeric: {
    fontVariant: ['tabular-nums'],
  },
  inputFocused: {
    borderColor: colors.brand,
  },
  inputError: {
    borderColor: colors.clay,
  },
  error: {
    marginTop: 5,
    fontSize: type.small,
    fontWeight: '600',
    color: colors.clay,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateButtonPressed: {
    backgroundColor: colors.brandTint,
    borderColor: colors.brand,
  },
  dateText: {
    fontSize: type.body,
    fontWeight: '600',
    color: colors.ink,
  },
  dateHint: {
    fontSize: type.small,
    fontWeight: '700',
    color: colors.brand,
  },
  pickerWrap: {
    marginTop: 8,
    gap: 8,
  },
  suggestions: {
    marginTop: 8,
  },
  suggestionLabel: {
    fontSize: type.tiny,
    fontWeight: '700',
    color: colors.inkFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 5,
  },
  suggestionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestionChip: {
    minHeight: 36,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.paper,
  },
  suggestionChipPressed: {
    backgroundColor: colors.brandTint,
    borderColor: colors.brand,
  },
  suggestionText: {
    fontSize: type.small,
    fontWeight: '600',
    color: colors.inkSoft,
  },
  actions: {
    marginTop: 20,
    gap: 8,
  },
  secondaryAction: {
    marginTop: 0,
  },
})
