import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import AppButton from '../../components/AppButton'
import Card from '../../components/Card'
import PaymentModal from '../../components/PaymentModal'
import Screen from '../../components/Screen'
import { groupDebts, naira } from '../../lib/ledger'
import { useLedger } from '../../lib/store'
import { colors, type } from '../../theme'

export default function DebtsScreen() {
  const { ledger, payDebt } = useLedger()
  const groups = groupDebts(ledger.recs, ledger.jobs)
  const [selected, setSelected] = useState<{ name: string; total: number } | null>(
    null,
  )

  function onConfirm(name: string, amount: number) {
    payDebt(name, amount)
    setSelected(null)
  }

  return (
    <Screen>
      <Card title="Who owes you">
        {groups.length ? (
          groups.map((group, index) => (
            <View
              key={group.name}
              style={[styles.row, index === groups.length - 1 && styles.rowLast]}
            >
              <View style={styles.left}>
                <Text style={styles.name}>{group.name}</Text>
                <Text style={styles.meta}>
                  {group.recs.length + group.jobs.length}{' '}
                  {group.recs.length + group.jobs.length === 1
                    ? 'record'
                    : 'records'}
                  {group.phone ? ` · ${group.phone}` : ''}
                </Text>
              </View>
              <View style={styles.right}>
                <Text style={styles.amount}>{naira(group.total)}</Text>
                <AppButton
                  label="Got payment"
                  variant="inline"
                  accessibilityLabel={`Record payment from ${group.name}, owes ${naira(group.total)}`}
                  onPress={() =>
                    setSelected({ name: group.name, total: group.total })
                  }
                />
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>No one owes you right now.</Text>
        )}
      </Card>

      {selected ? (
        <PaymentModal
          key={selected.name}
          debt={selected}
          onClose={() => setSelected(null)}
          onConfirm={onConfirm}
        />
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  left: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: type.body,
    fontWeight: '700',
    color: colors.ink,
  },
  meta: {
    marginTop: 2,
    fontSize: type.small,
    color: colors.inkSoft,
  },
  right: {
    alignItems: 'flex-end',
    flexShrink: 0,
    gap: 4,
  },
  amount: {
    fontSize: type.body,
    fontWeight: '800',
    color: colors.ochre,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    color: colors.inkSoft,
    textAlign: 'center',
    paddingVertical: 22,
    fontSize: type.label,
  },
})
