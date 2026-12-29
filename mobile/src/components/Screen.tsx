import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLedger } from '../lib/store'
import { colors, radius, space, type } from '../theme'

/**
 * Scrollable screen body shared by every route. Shows a storage warning above
 * the content whenever the last write to device storage failed.
 */
export default function Screen({ children }: { children: ReactNode }) {
  const { storageError } = useLedger()

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {storageError ? (
        <View style={styles.alert} accessibilityRole="alert">
          <Text style={styles.alertText}>
            Could not save just now. Your device storage may be full. Share a
            backup from History, then free up some space.
          </Text>
        </View>
      ) : null}
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: space.xxl,
  },
  alert: {
    backgroundColor: colors.clayTint,
    borderWidth: 1,
    borderColor: colors.clay,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    marginBottom: 14,
  },
  alertText: {
    color: colors.clay,
    fontSize: type.label,
    fontWeight: '600',
  },
})
