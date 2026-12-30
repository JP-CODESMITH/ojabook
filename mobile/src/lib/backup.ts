import * as DocumentPicker from 'expo-document-picker'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import {
  parseBackup,
  today,
  toCsv,
  type Job,
  type Ledger,
  type Rec,
} from './ledger'

async function shareText(
  filename: string,
  text: string,
  mimeType: string,
  dialogTitle: string,
): Promise<void> {
  const file = new File(Paths.cache, filename)
  if (file.exists) file.delete()
  await file.write(text)
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.')
  }
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle })
}

export function shareCsv(recs: Rec[], jobs: Job[] = []): Promise<void> {
  return shareText(
    `ojabook-${today()}.csv`,
    toCsv(recs, jobs),
    'text/csv',
    'Share Ojabook spreadsheet',
  )
}

export function shareBackup(ledger: Ledger): Promise<void> {
  return shareText(
    `ojabook-backup-${today()}.json`,
    JSON.stringify(ledger),
    'application/json',
    'Share Ojabook backup',
  )
}

/**
 * Lets the user pick a backup file and returns the parsed ledger.
 * Resolves null when the picker is dismissed without choosing a file.
 */
export async function pickBackup(): Promise<Ledger | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  })
  if (result.canceled) return null
  const asset = result.assets[0]
  const text = await new File(asset.uri).text()
  return parseBackup(text)
}
