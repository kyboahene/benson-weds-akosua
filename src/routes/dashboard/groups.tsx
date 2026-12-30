import { useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { errorMessage, useAuth } from '../../lib/app'
import { CardGridSkeleton, EmptyState, Pagination, usePageSlice } from '../../components/dashboard-ui'
import { Delete, Plus } from '../../components/icons'
import { Button, Checkbox, Input, Modal } from '../../components/ui'

export const Route = createFileRoute('/dashboard/groups')({ component: GroupsPage })

function GroupsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token ? { token } : 'skip') as any
  const createGroup = useMutation(api.groups.createGroup)
  const deleteGroup = useMutation(api.groups.deleteGroup)
  const setVisibility = useMutation(api.groups.setGroupRegistrationVisibility)
  const groupRows = groups ?? []
  const { page, setPage, pageCount, pageSize, total, items: pageGroups } = usePageSlice(groupRows)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [showOnForm, setShowOnForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!token) return
    setError(null)
    setBusy(true)
    try {
      await createGroup({ token, name, description: description || undefined, showOnRegistration: showOnForm || undefined })
      setName('')
      setDescription('')
      setShowOnForm(false)
      setModalOpen(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">Groups</h1>
          <p className="m-0 max-w-2xl text-sm text-[var(--sea-ink-soft)]">
            Groups organise guests and choose who gets a group message. Turn on “Show on registration form” and guests can pick the group themselves when they register, so you don’t have to tag them one by one.
          </p>
        </div>
        <Button type="button" onClick={() => { setError(null); setModalOpen(true) }}>
          <Plus size={16} /> New group
        </Button>
      </div>

      <Modal
        open={modalOpen}
        title="Create a group"
        description="Use groups to organize guests and target messages."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={onSubmit}>
          <label className="mb-4 block">
            <span className="mb-1.5 block text-sm font-bold">Name *</span>
            <Input required autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Bride’s family" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">Description (optional)</span>
            <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Who belongs here?" />
          </label>
          <div className="mt-4">
            <Checkbox checked={showOnForm} onChange={setShowOnForm} label="Let guests pick this group when they register" />
          </div>
          {error ? <div className="demo-alert demo-alert-danger mt-4">{error}</div> : null}
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</Button>
          </div>
        </form>
      </Modal>

      <section>
        {!groups ? (
          <CardGridSkeleton count={6} />
        ) : groups.length === 0 ? (
          <div className="demo-panel"><EmptyState>No groups yet.</EmptyState></div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pageGroups.map((g: any) => (
                <article key={g._id} className="demo-card flex items-start justify-between gap-3">
                  <div>
                    <h2 className="m-0 text-base font-bold">{g.name}</h2>
                    {g.description ? <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">{g.description}</p> : null}
                    <p className="mt-2"><span className="demo-pill">{g.memberCount} guest{g.memberCount === 1 ? '' : 's'}</span></p>
                    <div className="mt-3">
                      <Checkbox
                        checked={Boolean(g.showOnRegistration)}
                        onChange={async (show) => {
                          if (!token) return
                          setError(null)
                          try {
                            await setVisibility({ token, groupId: g._id, show })
                          } catch (err) {
                            window.alert(errorMessage(err))
                          }
                        }}
                        label="Show on registration form"
                      />
                    </div>
                  </div>
                  {isAdmin ? (
                    <button type="button" className="icon-action icon-action-danger" aria-label={`Delete ${g.name}`} title="Delete" onClick={async () => {
                      if (!token || !window.confirm(`Delete group “${g.name}”? Guests are unlinked, not deleted.`)) return
                      await deleteGroup({ token, groupId: g._id })
                    }}>
                      <Delete size={20} />
                    </button>
                  ) : null}
                </article>
              ))}
            </div>
            <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} />
          </>
        )}
      </section>
    </div>
  )
}
