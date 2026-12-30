import { useMemo, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { formatDateTime, formatMoney, useAuth } from '../../lib/app'
import { EmptyState, Pagination, PhoneListSkeleton, Skeleton, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { ChevronDown, Close, Delete, Edit, Plus, Printer } from '../../components/icons'
import { Button, Input, Select } from '../../components/ui'
import { printGiftTag } from '../../lib/gift-tag'

export const Route = createFileRoute('/dashboard/gifts')({
  validateSearch: (search: Record<string, unknown>) => ({
    created: typeof search.created === 'string' ? search.created : undefined,
  }),
  component: GiftsPage,
})

const RECIPIENT_LABEL: Record<string, string> = { BRIDE: 'Bride', GROOM: 'Groom', BOTH: 'Both' }

const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

/** "g12", "g 12", "G-012" and "g012" all find G-012; "G-0" narrows to every tag that starts G-0. */
function matchesReference(reference: string | undefined, needle: string) {
  if (!reference) return false
  const typed = /^g[\s-]*(\d+)$/i.exec(needle.trim())
  const issued = /^G-(\d+)$/.exec(reference)
  if (typed && issued && Number(typed[1]) === Number(issued[1])) return true
  const needleCompact = compact(needle)
  return needleCompact.length > 0 && compact(reference).includes(needleCompact)
}

function GiftsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const isRegistrar = user?.role === 'REGISTRAR'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = useQuery(api.gifts.listGifts, token ? { token } : 'skip') as any
  const deleteGift = useMutation(api.gifts.deleteGift)
  const { created } = Route.useSearch()
  const navigate = useNavigate()
  const allGifts = (data?.gifts ?? []) as any[]

  const [search, setSearch] = useState('')
  const [recipientFilter, setRecipientFilter] = useState('ALL')
  const [donorTypeFilter, setDonorTypeFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [showFilters, setShowFilters] = useState(false)
  const filterCount = [recipientFilter, donorTypeFilter, categoryFilter].filter((value) => value !== 'ALL').length

  const giftRows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const digits = needle.replace(/\D/g, '')
    return allGifts.filter((g) => {
      if (recipientFilter !== 'ALL' && (g.recipient ?? 'NONE') !== recipientFilter) return false
      if (donorTypeFilter !== 'ALL' && (g.donorType ?? 'INDIVIDUAL') !== donorTypeFilter) return false
      if (categoryFilter !== 'ALL' && g.category !== categoryFilter) return false
      if (!needle) return true
      return (
        matchesReference(g.reference, needle) ||
        [g.donorName, g.description, g.notes, g.guestName].some((field) => field?.toLowerCase().includes(needle)) ||
        (digits.length >= 3 && (g.donorPhone ?? '').replace(/\D/g, '').includes(digits))
      )
    })
  }, [allGifts, search, recipientFilter, donorTypeFilter, categoryFilter])
  const { page, setPage, pageCount, pageSize, total, items: pageGifts } = usePageSlice(
    giftRows,
    10,
    `${search}|${recipientFilter}|${donorTypeFilter}|${categoryFilter}`,
  )
  const createdGift = created ? allGifts.find((g) => g.reference === created) : undefined
  const printTag = (g: any) => printGiftTag({ reference: g.reference, donorName: g.donorName, recipient: g.recipient, description: g.description })
  const clearFilters = () => {
    setSearch('')
    setRecipientFilter('ALL')
    setDonorTypeFilter('ALL')
    setCategoryFilter('ALL')
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-4 sm:mb-6">
        <div>
          <h1 className="display-title mb-1 text-3xl font-semibold sm:text-4xl">Gifts</h1>
          <p className="m-0 hidden text-sm text-[var(--sea-ink-soft)] sm:block">Record gifts by donor name. A guest link is optional and can be added later.</p>
        </div>
        <Link
          to="/dashboard/gift-form"
          search={{ giftId: undefined, guestId: undefined }}
          style={{ color: '#16294d' }}
          className="phone-fab phone-fab-gold inline-flex items-center gap-2 rounded-full border border-[#a8861a]/40 bg-gradient-to-b from-[#d9b23a] to-[#c9a227] px-5 py-2.5 text-sm font-bold text-[#16294d] shadow-[0_10px_24px_rgba(201,162,39,0.35)] no-underline transition hover:brightness-105"
        >
          <Plus size={17} /> <span className="phone-fab-label">Record a gift</span>
        </Link>
      </div>

      {createdGift ? (
        <div className="demo-alert mb-4 flex flex-wrap items-center justify-between gap-3" role="status">
          <span>
            Gift recorded. Write <strong className="text-lg">{createdGift.reference}</strong> on the item or envelope so it can be found again.
          </span>
          <span className="flex gap-2">
            <Button type="button" onClick={() => printTag(createdGift)}><Printer size={16} /> Print tag</Button>
            <Button type="button" variant="outline" onClick={() => void navigate({ to: '/dashboard/gifts', search: { created: undefined }, replace: true })}>
              <Close size={16} /> Dismiss
            </Button>
          </span>
        </div>
      ) : null}

      <section className="demo-panel phone-flush">
        <div className="guest-filters mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <Input
            type="search"
            aria-label="Search gifts"
            placeholder="Tag, name or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            className="guest-filter-trigger"
            aria-expanded={showFilters}
            aria-controls="gift-filter-options"
            onClick={() => setShowFilters((open) => !open)}
          >
            Filters{filterCount ? ` (${filterCount})` : ''} <ChevronDown size={16} aria-hidden="true" />
          </Button>
          <div id="gift-filter-options" className="guest-filter-options" data-expanded={showFilters}>
            <Select
              label="Filter by who the gift is for"
              value={recipientFilter}
              onChange={setRecipientFilter}
              options={[
                { value: 'ALL', label: 'For anyone' },
                { value: 'BRIDE', label: 'For the bride' },
                { value: 'GROOM', label: 'For the groom' },
                { value: 'BOTH', label: 'For both' },
                { value: 'NONE', label: 'Not specified' },
              ]}
            />
            <Select
              label="Filter by donor type"
              value={donorTypeFilter}
              onChange={setDonorTypeFilter}
              options={[
                { value: 'ALL', label: 'All donors' },
                { value: 'INDIVIDUAL', label: 'Individuals' },
                { value: 'ORGANIZATION', label: 'Organizations' },
              ]}
            />
            <Select
              label="Filter by gift type"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: 'ALL', label: 'All gift types' },
                { value: 'CASH', label: 'Cash' },
                { value: 'ITEM', label: 'Item / object' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </div>
        </div>
        <div className="mb-4 flex flex-wrap gap-3" aria-busy={!data}>
          {data ? (
            <>
              <span className="demo-pill">{giftRows.length === data.total ? 'Total gifts' : 'Showing'}: <strong>{giftRows.length}{giftRows.length === data.total ? '' : ` of ${data.total}`}</strong></span>
              {!isRegistrar ? <span className="demo-pill">Cash total: <strong>{formatMoney(giftRows.filter((g) => g.category === 'CASH').reduce((sum, g) => sum + (g.amount ?? 0), 0))}</strong></span> : null}
              {search || filterCount ? <button type="button" onClick={clearFilters} className="cursor-pointer text-sm font-semibold underline underline-offset-4">Clear search and filters</button> : null}
            </>
          ) : (
            <><Skeleton className="h-7 w-32 rounded-full" /><Skeleton className="h-7 w-36 rounded-full" /></>
          )}
        </div>
        {!data ? (
          <>
            <PhoneListSkeleton />
            <div className="hidden sm:block"><TableSkeleton headers={['Tag', 'Donor', 'Phone', 'Donor type', 'For', 'Gift', 'Value', 'Received', '']} rows={8} /></div>
          </>
        ) : data.gifts.length === 0 ? (
          <EmptyState><p className="m-0">No gifts recorded yet. Tap <strong>Record a gift</strong> when the first one arrives.</p></EmptyState>
        ) : giftRows.length === 0 ? (
          <EmptyState><p className="m-0">No gifts match. <button type="button" onClick={clearFilters} className="cursor-pointer font-semibold underline underline-offset-4">Clear search and filters</button></p></EmptyState>
        ) : (
          <>
          <ul className="phone-list sm:hidden" aria-label="Gift list">
            {pageGifts.map((g: any) => {
              const value = g.category === 'CASH' ? formatMoney(g.amount ?? 0, g.currency ?? 'GHS') : g.category === 'ITEM' ? 'Item' : 'Other'
              const recipient = RECIPIENT_LABEL[g.recipient]
              const date = new Date(g.receivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
              const body = (
                <span className="phone-row-main">
                  <strong className="phone-row-title">{g.donorName}</strong>
                  <span className="phone-row-sub">{g.description}{recipient ? ` · for ${recipient}` : ''}</span>
                  <span className="phone-row-meta">{[g.reference, date].filter(Boolean).join(' · ')}{g.donorType === 'ORGANIZATION' ? ' · Organization' : ''}</span>
                </span>
              )
              return (
                <li key={g._id} className="phone-row">
                  {g.canEdit ? (
                    <Link to="/dashboard/gift-form" search={{ giftId: g._id, guestId: undefined }} aria-label={`Edit gift from ${g.donorName}`} className="phone-row-link">{body}</Link>
                  ) : (
                    <div className="phone-row-link">{body}</div>
                  )}
                  <div className="phone-row-end">
                    <strong className="phone-row-value">{value}</strong>
                    {g.reference && g.canEdit ? (
                      <button type="button" className="icon-action phone-row-print" aria-label={`Print tag ${g.reference}`} onClick={() => printTag(g)}><Printer size={18} /></button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="hidden sm:block">
          <ResponsiveTable label="Gift list" headers={['Tag', 'Donor', 'Phone', 'Donor type', 'For', 'Gift', 'Value', 'Received', '']}>
                {pageGifts.map((g: any) => (
                  <tr role="row" key={g._id}>
                    <TableCell label="Tag" className="whitespace-nowrap"><strong>{g.reference ?? '—'}</strong></TableCell>
                    <TableCell label="Donor" className="min-w-[8.5rem]"><strong>{g.donorName}</strong></TableCell>
                    <TableCell label="Phone" className="whitespace-nowrap text-sm">{g.donorPhone ?? g.guestPhone ?? '—'}</TableCell>
                    <TableCell label="Donor type" className="whitespace-nowrap text-sm">
                      {g.donorType === 'ORGANIZATION' ? 'Organization' : g.guestName ? 'Guest' : 'Individual'}
                    </TableCell>
                    <TableCell label="For" className="whitespace-nowrap">{RECIPIENT_LABEL[g.recipient] ?? '—'}</TableCell>
                    <TableCell label="Gift" className="min-w-[7rem]">{g.description}</TableCell>
                    <TableCell label="Value" className="whitespace-nowrap">
                      {g.category === 'CASH' ? formatMoney(g.amount ?? 0, g.currency ?? 'GHS') : g.category === 'ITEM' ? 'Item' : 'Other'}
                    </TableCell>
                    <TableCell label="Received" className="whitespace-nowrap text-sm" title={formatDateTime(g.receivedAt)}>
                      {new Date(g.receivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {g.reference && g.canEdit ? (
                        <button type="button" className="icon-action" aria-label={`Print tag ${g.reference}`} title="Print tag" onClick={() => printTag(g)}>
                          <Printer size={20} />
                        </button>
                      ) : null}
                      {g.canEdit ? (
                        <Link to="/dashboard/gift-form" search={{ giftId: g._id, guestId: undefined }} className="icon-action" aria-label={`Edit gift from ${g.donorName}`} title="Edit">
                          <Edit size={20} />
                        </Link>
                      ) : null}
                      {isAdmin ? (
                        <button type="button" className="icon-action icon-action-danger" aria-label={`Delete gift from ${g.donorName}`} title="Delete" onClick={async () => {
                          if (!token || !window.confirm(`Delete gift from ${g.donorName}?`)) return
                          await deleteGift({ token, giftId: g._id })
                        }}>
                          <Delete size={20} />
                        </button>
                      ) : null}
                    </TableCell>
                  </tr>
                ))}
              </ResponsiveTable>
          </div>
          </>
        )}
        {data && giftRows.length > 0 ? <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} /> : null}
      </section>
    </div>
  )
}
