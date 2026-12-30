import { Outlet, createFileRoute } from '@tanstack/react-router'
import AppHeader from '../components/app/AppHeader'
import AppLoading from '../components/app/AppLoading'
import BottomNav from '../components/app/BottomNav'
import Onboarding from '../components/app/Onboarding'
import { jobsEnabled, useLedger } from '../lib/store'

export const Route = createFileRoute('/app')({
  component: AppLayout,
})

function AppLayout() {
  const { ledger, ready, setBizType, storageError } = useLedger()

  if (!ready) return <AppLoading />

  if (!ledger.bizType) {
    return (
      <div className="app-shell">
        <main className="app-main" id="main">
          <Onboarding onDone={setBizType} />
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="app-main" id="main">
        {storageError ? (
          <p className="storage-alert" role="alert">
            Could not save just now — your phone storage may be full. Download a
            backup from History, then free up some space.
          </p>
        ) : null}
        <Outlet />
      </main>
      <BottomNav showJobs={jobsEnabled(ledger)} />
    </div>
  )
}
