import { createFileRoute } from '@tanstack/react-router'
import { GuestLanding } from '../components/GuestLanding'

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>) => ({
    e: typeof search.e === 'string' ? search.e : undefined,
  }),
  component: HomePage,
})

function HomePage() {
  const { e } = Route.useSearch()
  return <GuestLanding qrToken={e} />
}
