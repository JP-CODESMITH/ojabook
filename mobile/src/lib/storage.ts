import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  STORAGE_KEY,
  emptyLedger,
  normalizeLedger,
  type Ledger,
} from './ledger'

/**
 * Device-local persistence for the ledger. Uses the same key and JSON shape as
 * the web app's localStorage so backups are interchangeable between the two.
 */
export async function loadLedger(): Promise<Ledger> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyLedger()
    return normalizeLedger(JSON.parse(raw))
  } catch {
    // Corrupt JSON or unreadable storage: start clean rather than crash.
    return emptyLedger()
  }
}

/** Resolves true when the ledger was written, false when storage rejected it. */
export async function saveLedger(ledger: Ledger): Promise<boolean> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(ledger))
    return true
  } catch {
    return false
  }
}
