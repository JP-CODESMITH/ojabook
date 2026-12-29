import { router, useLocalSearchParams } from 'expo-router'
import { StyleSheet, Text } from 'react-native'
import AppButton from '../../components/AppButton'
import Card from '../../components/Card'
import RecordForm from '../../components/RecordForm'
import Screen from '../../components/Screen'
import type { Rec } from '../../lib/ledger'
import { useLedger } from '../../lib/store'
import { colors, type } from '../../theme'

export default function EditRecordScreen() {
  const params = useLocalSearchParams<{ id: string }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id
  const { ledger, updateRecord } = useLedger()
  const rec = ledger.recs.find((r) => r.id === id)

  function goBackToHistory() {
    if (router.canGoBack()) router.back()
    else router.replace('/history')
  }

  if (!rec) {
    return (
      <Screen>
        <Card title="Record not found">
          <Text style={styles.hint}>It may have been deleted.</Text>
          <AppButton
            label="Back to history"
            variant="secondary"
            onPress={() => router.replace('/history')}
          />
        </Card>
      </Screen>
    )
  }

  function onSave(next: Rec) {
    updateRecord(next)
    goBackToHistory()
  }

  return (
    <Screen>
      <RecordForm
        key={rec.id}
        initial={rec}
        title="Edit record"
        submitLabel="Save changes"
        onSubmit={onSave}
        onCancel={goBackToHistory}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  hint: {
    fontSize: type.label,
    color: colors.inkSoft,
    marginBottom: 12,
  },
})
