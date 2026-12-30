import { router } from 'expo-router'
import { useState } from 'react'
import {
  Alert,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import AppButton from '../../components/AppButton'
import ChoiceGroup from '../../components/ChoiceGroup'
import Card from '../../components/Card'
import RecordRow from '../../components/RecordRow'
import Screen from '../../components/Screen'
import { pickBackup, shareBackup, shareCsv } from '../../lib/backup'
import { BIZ_TYPES, sortRecs } from '../../lib/ledger'
import { useLedger } from '../../lib/store'
import { colors, radius, tap, type } from '../../theme'

export default function HistoryScreen() {
  const { ledger, deleteRecord, replaceAll, setBizType } = useLedger()
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [sharing, setSharing] = useState<'csv' | 'json' | null>(null)
  const [restoring, setRestoring] = useState(false)

  const sorted = sortRecs(ledger.recs)
  const needle = query.trim().toLowerCase()
  const filtered = needle
    ? sorted.filter(
        (r) =>
          r.item.toLowerCase().includes(needle) ||
          (r.cust ?? '').toLowerCase().includes(needle),
      )
    : sorted

  function onEdit(id: string) {
    router.push({ pathname: '/edit/[id]', params: { id } })
  }

  function onDelete(id: string) {
    Alert.alert('Delete this record?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteRecord(id),
      },
    ])
  }

  async function onShareCsv() {
    setSharing('csv')
    try {
      await shareCsv(ledger.recs, ledger.jobs)
    } catch (err) {
      Alert.alert(
        'Could not share',
        err instanceof Error ? err.message : 'The spreadsheet could not be created.',
      )
    } finally {
      setSharing(null)
    }
  }

  async function onShareBackup() {
    setSharing('json')
    try {
      await shareBackup(ledger)
    } catch (err) {
      Alert.alert(
        'Could not share',
        err instanceof Error ? err.message : 'The backup could not be created.',
      )
    } finally {
      setSharing(null)
    }
  }

  async function onRestore() {
    setRestoring(true)
    try {
      const backup = await pickBackup()
      if (!backup) return
      Alert.alert(
        'Replace records?',
        `This replaces every record on this phone with the backup (${backup.recs.length} ${backup.recs.length === 1 ? 'record' : 'records'}).`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: () => replaceAll(backup),
          },
        ],
      )
    } catch (err) {
      Alert.alert(
        'Could not restore',
        err instanceof Error ? err.message : 'That file is not a valid Ojabook backup.',
      )
    } finally {
      setRestoring(false)
    }
  }

  return (
    <Screen>
      <Card title="Business type">
        {ledger.bizType ? (
          <ChoiceGroup
            label="Business type"
            options={BIZ_TYPES}
            value={ledger.bizType}
            onChange={setBizType}
          />
        ) : null}
        <Text style={styles.hint}>
          Jobs only appears for services and both. Changing this does not delete
          existing jobs.
        </Text>
      </Card>

      <Card title="All records">
        <Text style={styles.label} nativeID="history-filter-label">
          Search by name or item
        </Text>
        <TextInput
          style={[styles.input, focused && styles.inputFocused]}
          placeholder="e.g. Ada or rice"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel="Search records by name or item"
          autoComplete="off"
          autoCorrect={false}
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {filtered.length ? (
          <View style={styles.list}>
            {filtered.map((rec, index) => (
              <RecordRow
                key={rec.id}
                rec={rec}
                last={index === filtered.length - 1}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </View>
        ) : (
          <Text style={styles.empty}>
            {needle ? 'No records match that search.' : 'Nothing here yet.'}
          </Text>
        )}
      </Card>

      <Card title="Backup">
        <AppButton
          label="Share CSV (spreadsheet)"
          variant="secondary"
          loading={sharing === 'csv'}
          disabled={sharing !== null || restoring}
          onPress={onShareCsv}
        />
        <AppButton
          label="Share backup (JSON)"
          variant="secondary"
          loading={sharing === 'json'}
          disabled={sharing !== null || restoring}
          onPress={onShareBackup}
          style={styles.backupButton}
        />
        <AppButton
          label="Restore from backup"
          variant="secondary"
          loading={restoring}
          disabled={sharing !== null || restoring}
          onPress={onRestore}
          style={styles.backupButton}
        />
        <Text style={styles.hint}>
          Your records live only on this phone. Share a backup now and then and
          keep it somewhere safe. Backups work with Ojabook on the web too.
        </Text>
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  label: {
    fontSize: type.label,
    fontWeight: '700',
    color: colors.inkSoft,
    marginBottom: 6,
  },
  input: {
    minHeight: tap,
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontSize: type.body,
  },
  inputFocused: {
    borderColor: colors.brand,
  },
  list: {
    marginTop: 12,
  },
  empty: {
    color: colors.inkSoft,
    textAlign: 'center',
    paddingVertical: 22,
    fontSize: type.label,
  },
  backupButton: {
    marginTop: 8,
  },
  hint: {
    marginTop: 12,
    fontSize: type.small,
    color: colors.inkSoft,
  },
})
