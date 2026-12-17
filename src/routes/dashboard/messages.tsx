import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { formatDateTime, useAuth } from '../../lib/app'
import { EmptyState, ListSkeleton, Pagination, usePageSlice } from '../../components/dashboard-ui'
import { Messages, Send } from '../../components/icons'

export const Route = createFileRoute('/dashboard/messages')({ component: MessagesPage })

function MessagesPage() {
  const { token } = useAuth()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const campaigns = useQuery(api.messages.listCampaigns, token ? { token } : 'skip') as any
  const [openCampaign, setOpenCampaign] = useState<string | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recipients = useQuery(
    api.messages.listRecipients,
    token && openCampaign ? { token, campaignId: openCampaign as never } : 'skip',
  ) as any
  const campaignRows = campaigns ?? []
  const { page, setPage, pageCount, pageSize, total, items: pageCampaigns } = usePageSlice(campaignRows)
  const recipientRows = recipients ?? []
  const recipientPagination = usePageSlice(recipientRows, 10, openCampaign ?? '')

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">SMS Messages</h1>
        </div>
        <Link
          to="/dashboard/message-form"
          className="inline-flex items-center gap-2 rounded-full border border-[#a8861a]/40 bg-gradient-to-b from-[#d9b23a] to-[#c9a227] px-5 py-2.5 text-sm font-bold text-[#16294d] shadow-[0_10px_24px_rgba(201,162,39,0.35)] no-underline transition hover:brightness-105"
        >
          <Send size={16} /> Send SMS
        </Link>
      </div>

      <section className="demo-panel">
        <h2 className="demo-section-title mb-4 flex items-center gap-2"><Messages size={20} /> Campaign history</h2>
        {!campaigns ? (
          <ListSkeleton count={5} />
        ) : campaigns.length === 0 ? (
          <EmptyState>No campaigns yet.</EmptyState>
        ) : (
          <div className="space-y-3">
            {pageCampaigns.map((campaign: any) => {
              const audience = campaign.recipientScope === 'RSVP'
                ? campaign.rsvpStatus === 'CONFIRMED' ? 'Confirmed RSVPs' : campaign.rsvpStatus === 'DECLINED' ? 'Declined RSVPs' : 'Awaiting RSVPs'
                : campaign.recipientScope === 'GROUP' ? 'Group audience'
                  : campaign.recipientScope === 'SELECTED' ? 'Selected guests'
                    : campaign.recipientScope === 'ALL' ? 'All guests' : null
              return (
              <article key={campaign._id} className="demo-list-item">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{campaign.title}</strong>
                  <span className="flex gap-2">
                    {audience ? <span className="demo-pill">{audience}</span> : null}
                    <span className="demo-pill">{campaign.status === 'MOCK' ? 'MOCK (no Hubtel keys)' : campaign.status}</span>
                    <span className="demo-pill">{formatDateTime(campaign.createdAt)}</span>
                  </span>
                </div>
                <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">“{campaign.body}”</p>
                <p className="mt-1 text-sm">
                  {campaign.recipientCount} recipients · {campaign.sentCount} sent · {campaign.mockCount} mock · {campaign.failedCount} failed
                </p>
                <button
                  type="button"
                  className="demo-button demo-button-secondary mt-2 !px-3 !py-1 text-sm"
                  onClick={() => setOpenCampaign(openCampaign === campaign._id ? null : campaign._id)}
                >
                  {openCampaign === campaign._id ? 'Hide recipients' : 'View recipients'}
                </button>
                {openCampaign === campaign._id ? (
                  !recipients ? (
                    <div className="mt-3"><ListSkeleton count={3} /></div>
                  ) : (
                    <>
                      <ul className="mt-3 space-y-1 p-0 text-sm">
                        {recipientPagination.items.map((recipient: any) => (
                          <li key={recipient._id} className="flex flex-wrap justify-between gap-2">
                            <span>{recipient.fullName} · {recipient.phone}</span>
                            <span className="demo-pill">{recipient.status}{recipient.detail ? ` — ${recipient.detail}` : ''}</span>
                          </li>
                        ))}
                      </ul>
                      <Pagination page={recipientPagination.page} pageCount={recipientPagination.pageCount} total={recipientPagination.total} pageSize={recipientPagination.pageSize} onPageChange={recipientPagination.setPage} />
                    </>
                  )
                ) : null}
              </article>
              )
            })}
          </div>
        )}
        {campaigns && campaigns.length > 0 ? <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} /> : null}
      </section>
    </main>
  )
}
