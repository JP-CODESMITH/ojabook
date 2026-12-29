import { useSyncExternalStore } from 'react'
import {
  allocatePayment,
  emptyLedger,
  normalizeLedger,
  type Ledger,
  type Rec,
} from './ledger'
import { loadLedger, saveLedger } from './storage'

/* ==========================================================================
   Ojabook mobile store
   --------------------------------------------------------------------------
   Mirrors the web store's hook API over an AsyncStorage-backed snapshot.
   Writes are optimistic and serialised so an older save can never land after a
   newer one. `storageError` turns on when the device rejects a write.
   ========================================================================== */

interface Snapshot {
  ledger: Ledger
  ready: boolean
  /** True when the last write failed (e.g. device storage is full). */
  storageError: boolean
}

let snapshot: Snapshot = {
  ledger: emptyLedger(),
  ready: false,
  storageError: false,
}

let hydrationStarted = false
const listeners = new Set<() => void>()
let writeQueue: Promise<void> = Promise.resolve()

function emit(): void {
  for (const listener of listeners) listener()
}

function startHydration(): void {
  if (hydrationStarted) return
  hydrationStarted = true
  void loadLedger().then((ledger) => {
    snapshot = { ledger, ready: true, storageError: snapshot.storageError }
    emit()
  })
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  startHydration()
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): Snapshot {
  return snapshot
}

function persist(ledger: Ledger): void {
  writeQueue = writeQueue.then(async () => {
    const ok = await saveLedger(ledger)
    if (!ok) {
      snapshot = { ...snapshot, storageError: true }
      emit()
    } else if (snapshot.storageError) {
      snapshot = { ...snapshot, storageError: false }
      emit()
    }
  })
}

function commit(next: Ledger): void {
  snapshot = { ...snapshot, ledger: next, ready: true }
  emit()
  persist(next)
}

/* ------------------------------------------------------------------ hooks */

export interface LedgerStore extends Snapshot {
  addRecord: (rec: Rec) => void
  updateRecord: (rec: Rec) => void
  deleteRecord: (id: string) => void
  setBiz: (biz: string) => void
  payDebt: (name: string, amount: number) => void
  replaceAll: (ledger: Ledger) => void
}

export function useLedger(): LedgerStore {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  return {
    ledger: snap.ledger,
    ready: snap.ready,
    storageError: snap.storageError,
    addRecord: (rec) =>
      commit({
        ...snapshot.ledger,
        recs: [...snapshot.ledger.recs, rec],
      }),
    updateRecord: (rec) =>
      commit({
        ...snapshot.ledger,
        recs: snapshot.ledger.recs.map((r) => (r.id === rec.id ? rec : r)),
      }),
    deleteRecord: (id) =>
      commit({
        ...snapshot.ledger,
        recs: snapshot.ledger.recs.filter((r) => r.id !== id),
      }),
    setBiz: (biz) => commit({ ...snapshot.ledger, biz }),
    payDebt: (name, amount) =>
      commit({
        ...snapshot.ledger,
        recs: allocatePayment(snapshot.ledger.recs, name, amount),
      }),
    replaceAll: (ledger) => commit(normalizeLedger(ledger)),
  }
}
