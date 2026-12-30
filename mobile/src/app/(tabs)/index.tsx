import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import AppButton from '../../components/AppButton'
import Card from '../../components/Card'
import ChoiceGroup from '../../components/ChoiceGroup'
import RecordRow from '../../components/RecordRow'
import Screen from '../../components/Screen'
import TrendChart from '../../components/TrendChart'
import {
  RANGES,
  naira,
  sortRecs,
  summarize,
  type Range,
} from '../../lib/ledger'
import { useLedger } from '../../lib/store'
import { colors, type } from '../../theme'

const RANGE_OPTIONS = RANGES.map((r) => ({ value: r.value, label: r.label }))

export default function HomeScreen() {
  const { ledger } = useLedger()
  const [range, setRange] = useState<Range>('month')

  const { sales, collected, expenses, profit, owed } = summarize(
    ledger.recs,
    range,
    ledger.jobs,
  )
  const recent = sortRecs(ledger.recs).slice(0, 5)
  const rangeLabel =
    RANGES.find((r) => r.value === range)?.label.toLowerCase() ?? ''

  return (
    <Screen>
      <Card>
        <Text style={styles.eyebrow}>Show</Text>
        <ChoiceGroup
          label="Show period"
          options={RANGE_OPTIONS}
          value={range}
          onChange={setRange}
        />

        <View style={styles.hero}>
          <Text style={styles.heroLabel}>
            {profit >= 0 ? 'Profit' : 'Loss'}
          </Text>
          <Text
            style={[styles.heroValue, profit >= 0 ? styles.pos : styles.neg]}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityLabel={`${profit >= 0 ? 'Profit' : 'Loss'} ${naira(Math.abs(profit))} for ${rangeLabel}`}
          >
            {naira(Math.abs(profit))}
          </Text>
          <Text style={styles.heroSub}>
            Cash in minus expenses, {rangeLabel}
          </Text>
        </View>

        <View style={styles.statRow}>
          <Stat
            label="Cash in"
            value={naira(collected)}
            tone="pos"
            sub={`Billed ${naira(sales)}`}
          />
          <Stat label="Expenses" value={naira(expenses)} tone="neg" />
        </View>
        <View style={styles.statRowSingle}>
          <Stat
            label="Customers owe you"
            value={naira(owed)}
            tone="warn"
            sub="All time"
          />
        </View>
      </Card>

      <Card title="Recent">
        {recent.length ? (
          recent.map((rec, index) => (
            <RecordRow
              key={rec.id}
              rec={rec}
              last={index === recent.length - 1}
            />
          ))
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              No records yet. Record your first sale and it will show up here.
            </Text>
            <AppButton
              label="Record your first sale"
              variant="secondary"
              onPress={() => router.push('/add')}
              style={styles.emptyButton}
            />
          </View>
        )}
      </Card>

      <TrendChart recs={ledger.recs} jobs={ledger.jobs} />
    </Screen>
  )
}

function Stat({
  label,
  value,
  tone,
  sub,
}: {
  label: string
  value: string
  tone: 'pos' | 'neg' | 'warn'
  sub?: string
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, tone === 'pos' && styles.pos, tone === 'neg' && styles.neg, tone === 'warn' && styles.warn]}>
        {value}
      </Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  eyebrow: {
    fontSize: type.tiny,
    fontWeight: '800',
    color: colors.inkFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  hero: {
    marginTop: 18,
    marginBottom: 14,
  },
  heroLabel: {
    fontSize: type.label,
    fontWeight: '800',
    color: colors.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  heroValue: {
    fontSize: type.hero,
    fontWeight: '800',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  heroSub: {
    fontSize: type.small,
    color: colors.inkFaint,
    marginTop: 2,
  },
  statRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statRowSingle: {
    marginTop: 10,
  },
  stat: {
    flex: 1,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 12,
  },
  statLabel: {
    fontSize: type.tiny,
    fontWeight: '700',
    color: colors.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  statSub: {
    marginTop: 2,
    fontSize: type.tiny,
    color: colors.inkFaint,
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
  empty: {
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  emptyText: {
    color: colors.inkSoft,
    textAlign: 'center',
    fontSize: type.label,
  },
  emptyButton: {
    alignSelf: 'stretch',
  },
})
