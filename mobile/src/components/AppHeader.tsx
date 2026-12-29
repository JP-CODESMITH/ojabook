import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLedger } from '../lib/store'
import { colors, radius, type } from '../theme'
import Logo from './Logo'

export default function AppHeader() {
  const insets = useSafeAreaInsets()
  const { ledger, setBiz } = useLedger()
  const [focused, setFocused] = useState(false)

  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      <View style={styles.bar}>
        <View style={styles.brandline}>
          <Logo size={26} />
          <View style={styles.brandText}>
            <Text style={styles.title} accessibilityRole="header">
              Ojabook
            </Text>
            <Text style={styles.status}>Saved on this phone</Text>
          </View>
        </View>
        <TextInput
          style={[styles.bizInput, focused && styles.bizInputFocused]}
          placeholder="Business name"
          placeholderTextColor="rgba(255,255,255,0.72)"
          accessibilityLabel="Business name"
          autoComplete="off"
          autoCorrect={false}
          maxLength={40}
          returnKeyType="done"
          value={ledger.biz}
          onChangeText={setBiz}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.brand,
    borderBottomWidth: 2,
    borderBottomColor: colors.brandDeep,
    paddingBottom: 10,
    paddingHorizontal: 14,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 1,
  },
  brandText: {
    flexShrink: 1,
  },
  title: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  status: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: type.tiny,
    fontWeight: '600',
  },
  bizInput: {
    minHeight: 40,
    minWidth: 110,
    maxWidth: '48%',
    flexGrow: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    borderRadius: radius.sm,
    color: colors.white,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 14,
    textAlign: 'right',
  },
  bizInputFocused: {
    borderColor: colors.white,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
})
