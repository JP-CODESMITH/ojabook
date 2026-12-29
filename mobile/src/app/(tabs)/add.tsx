import { router } from 'expo-router'
import RecordForm from '../../components/RecordForm'
import Screen from '../../components/Screen'
import type { Rec } from '../../lib/ledger'
import { useLedger } from '../../lib/store'

export default function AddScreen() {
  const { addRecord } = useLedger()

  function onSave(rec: Rec) {
    addRecord(rec)
    router.replace('/')
  }

  return (
    <Screen>
      <RecordForm
        title="New record"
        submitLabel="Save record"
        onSubmit={onSave}
      />
    </Screen>
  )
}
