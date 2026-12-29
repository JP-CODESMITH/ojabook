import { StyleSheet, Text, View } from 'react-native'
import { naira, owed, type Rec } from '../lib/ledger'
import { colors, radius, type } from '../theme'
import AppButton from './AppButton'

interface Props {
  rec: Rec
  last?: boolean
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
}

export default function RecordRow({ rec, last, onEdit, onDelete }: Props) {
  const remaining = owed(rec)

  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.left}>
        <Text style={styles.item}>{rec.item || 'Untitled'}</Text>
        <Text style={styles.meta}>
          {rec.date}
          {rec.cust ? `  ·  ${rec.cust}` : ''}
        </Text>
        {rec.type === 'sale' ? (
          remaining > 0 ? (
            <View style={[styles.pill, styles.pillCredit]}>
              <Text style={[styles.pillText, styles.pillCreditText]}>
                owes {naira(remaining)}
              </Text>
            </View>
          ) : (
            <View style={styles.pill}>
              <Text style={styles.pillText}>paid</Text>
            </View>
          )
        ) : (
          <View style={[styles.pill, styles.pillCat]}>
            <Text style={[styles.pillText, styles.pillCatText]}>
              {rec.cat || 'Expense'}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.right}>
        <Text style={[styles.amt, rec.type === 'sale' ? styles.pos : styles.neg]}>
          {rec.type === 'sale' ? '+' : '\u2212'}
          {naira(rec.amount)}
        </Text>
        {onEdit || onDelete ? (
          <View style={styles.actions}>
            {onEdit ? (
              <AppButton
                label="Edit"
                variant="inline"
                onPress={() => onEdit(rec.id)}
                accessibilityLabel={`Edit ${rec.item || 'record'}`}
              />
            ) : null}
            {onDelete ? (
              <AppButton
                label="Delete"
                variant="inlineDanger"
                onPress={() => onDelete(rec.id)}
                accessibilityLabel={`Delete ${rec.item || 'record'}`}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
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
  item: {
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
  },
  amt: {
    fontSize: type.body,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pos: {
    color: colors.brand,
  },
  neg: {
    color: colors.clay,
  },
  pill: {
    alignSelf: 'flex-start',
    marginTop: 5,
    backgroundColor: colors.paperSunken,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pillText: {
    fontSize: type.tiny,
    fontWeight: '700',
    color: colors.inkSoft,
  },
  pillCredit: {
    backgroundColor: colors.ochreTint,
  },
  pillCreditText: {
    color: colors.ochre,
  },
  pillCat: {
    backgroundColor: colors.clayTint,
  },
  pillCatText: {
    color: colors.clay,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 4,
    marginRight: -6,
  },
})
