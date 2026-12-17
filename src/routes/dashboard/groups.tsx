import { useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { errorMessage, useAuth } from '../../lib/app'
import { Button, Input, Modal } from '../../components/ui'

export const Route = createFileRoute('/dashboard/groups')({ component: GroupsPage })

function GroupsPage() {
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups = useQuery(api.groups.listGroups, token ? { token } : 'skip') as any
  const createGroup = useMutation(api.groups.createGroup)
  const deleteGroup = useMutation(api.groups.deleteGroup)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!token) return
    setError(null)
    setBusy(true)
    try {
      await createGroup({ token, name, description: description || undefined })
      setName('')
      setDescription('')
      setModalOpen(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">Groups</h1>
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
          {error ? <div className="demo-alert demo-alert-danger mt-4">{error}</div> : null}
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create group'}</Button>
          </div>
        </form>
      </Modal>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {!groups ? (
          <p className="text-[var(--sea-ink-soft)]">Loading groups…</p>
        ) : groups.length === 0 ? (
          <p className="text-[var(--sea-ink-soft)]">No groups yet.</p>
        ) : (
          groups.map((g: any) => (
            <article key={g._id} className="demo-card flex items-start justify-between gap-3">
              <div>
                <h2 className="m-0 text-base font-bold">{g.name}</h2>
                {g.description ? <p className="mt-1 text-sm text-[var(--sea-ink-soft)]">{g.description}</p> : null}
                <p className="mt-2"><span className="demo-pill">{g.memberCount} guest{g.memberCount === 1 ? '' : 's'}</span></p>
              </div>
              {isAdmin ? (
                <Button
                  type="button"
                  variant="danger"
                  className="!px-2.5 !py-1.5"
                  title="Delete group (admin) — guests keep their other groups"
                  onClick={async () => {
                    if (!token || !window.confirm(`Delete group “${g.name}”? Guests are unlinked, not deleted.`)) return
                    await deleteGroup({ token, groupId: g._id })
                  }}
                >
                  <Trash2 size={14} />
                </Button>
              ) : null}
            </article>
          ))
        )}
      </section>
    </main>
  )
}
