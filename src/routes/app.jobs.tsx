import { createFileRoute } from '@tanstack/react-router'
import JobsPanel from '../components/app/Jobs'

export const Route = createFileRoute('/app/jobs')({
  component: JobsPanel,
})
