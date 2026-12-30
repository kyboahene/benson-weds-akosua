import { createFileRoute } from '@tanstack/react-router'
import { GuestLanding } from '../components/GuestLanding'

export const Route = createFileRoute('/checkin')({
  validateSearch: (search: Record<string, unknown>) => ({
    e: typeof search.e === 'string' ? search.e : undefined,
  }),
  component: CheckinPage,
})

function CheckinPage() {
  const { e } = Route.useSearch()
  return <GuestLanding qrToken={e} autoOpenForm />
}
