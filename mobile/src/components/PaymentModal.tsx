import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { naira } from '../lib/ledger'
import { colors, radius, tap, type } from '../theme'
import AppButton from './AppButton'

interface Props {
  debt: { name: string; total: number }
  onClose: () => void
  onConfirm: (name: string, amount: number) => void
}

/** Cross-platform replacement for the web `prompt()` used for debt payments. */
export default function PaymentModal({ debt, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets()
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)

  function confirm() {
    const value = parseFloat(amount)
    if (!(value > 0)) {
      setError('Enter a payment amount greater than zero.')
      return
    }
    if (value > debt.total) {
      setError(`That is more than the ${naira(debt.total)} owed.`)
      return
    }
    onConfirm(debt.name, value)
  }

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close payment dialog"
        />
        <View
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />
          <Text style={styles.title} accessibilityRole="header">
            Payment from {debt.name}
          </Text>
          <Text style={styles.subtitle}>
            Owes {naira(debt.total)} in total
          </Text>

          <Text style={styles.label}>Amount received ({'\u20a6'})</Text>
          <TextInput
            style={[
              styles.input,
              focused && styles.inputFocused,
              error ? styles.inputError : null,
            ]}
            value={amount}
            onChangeText={(text) => {
              setAmount(text)
              setError(null)
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus
            selectTextOnFocus
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel="Payment amount in naira"
            returnKeyType="done"
            onSubmitEditing={confirm}
          />
          <Text style={styles.hint}>
            The payment is applied to this customer&apos;s oldest debts first.
          </Text>
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <AppButton label="Record payment" onPress={confirm} />
            <AppButton label="Cancel" variant="secondary" onPress={onClose} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(24, 32, 26, 0.5)',
  },
  sheet: {
    backgroundColor: colors.paperRaised,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 2,
    fontSize: type.label,
    color: colors.inkSoft,
    marginBottom: 16,
  },
  label: {
    fontSize: type.label,
    fontWeight: '700',
    color: colors.inkSoft,
    marginBottom: 6,
  },
  input: {
    minHeight: tap,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 20,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  inputFocused: {
    borderColor: colors.brand,
  },
  inputError: {
    borderColor: colors.clay,
  },
  hint: {
    marginTop: 8,
    fontSize: type.small,
    color: colors.inkSoft,
  },
  error: {
    marginTop: 6,
    fontSize: type.small,
    fontWeight: '700',
    color: colors.clay,
  },
  actions: {
    marginTop: 16,
    gap: 8,
  },
})
