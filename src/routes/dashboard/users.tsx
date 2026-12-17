import { useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useAction, useMutation, useQuery } from 'convex/react'
import { Plus } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { errorMessage, useAuth } from '../../lib/app'
import { Button, Input, Modal, Select } from '../../components/ui'

export const Route = createFileRoute('/dashboard/users')({ component: UsersPage })

function UsersPage() {
  const { token, user } = useAuth()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const users = useQuery(api.auth.listUsers, token && user?.role === 'ADMIN' ? { token } : 'skip') as any
  const createUser = useAction(api.auth.createUser)
  const setUserActive = useMutation(api.auth.setUserActive)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'ADMIN' | 'HELPER'>('HELPER')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  if (user && user.role !== 'ADMIN') {
    return <main className="demo-alert">Team users are managed by admins only.</main>
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!token) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await createUser({ token, name, email: email.trim(), password, role })
      setNotice(`${role === 'ADMIN' ? 'Admin' : 'Helper'} account created for ${email.trim()}. Share the password securely (not SMS).`)
      setName('')
      setEmail('')
      setPassword('')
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
          <h1 className="display-title mb-1 text-4xl font-semibold">Team Users</h1>
        </div>
        <Button type="button" onClick={() => { setError(null); setNotice(null); setModalOpen(true) }}>
          <Plus size={16} /> Add team member
        </Button>
      </div>

      {notice ? <div className="demo-alert mb-4">{notice}</div> : null}

      <Modal
        open={modalOpen}
        title="Add a team member"
        description="Create an admin or helper account for someone supporting the day."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={onSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">Full name *</span>
              <Input autoFocus required value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">Email *</span>
              <Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">Password * (min. 6 characters)</span>
              <Input type="password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">Role *</span>
              <Select
                value={role}
                onChange={(value) => setRole(value as typeof role)}
                options={[
                  { value: 'HELPER', label: 'Helper (registrar)' },
                  { value: 'ADMIN', label: 'Admin' },
                ]}
              />
            </label>
          </div>
          {error ? <div className="demo-alert demo-alert-danger mt-4">{error}</div> : null}
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Creating…' : 'Create account'}
            </Button>
          </div>
        </form>
      </Modal>

      <section className="demo-panel">
        <h2 className="demo-section-title mb-3">Existing accounts</h2>
        {!users ? (
          <p className="text-[var(--sea-ink-soft)]">Loading users…</p>
        ) : (
          <div className="demo-table-shell">
            <table className="demo-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {users.map((u: any) => (
                  <tr key={u._id}>
                    <td><strong>{u.name}</strong></td>
                    <td>{u.email}</td>
                    <td><span className="demo-pill">{u.role}</span></td>
                    <td>{u.isActive ? 'Active' : 'Deactivated'}</td>
                    <td>
                      <button
                        type="button"
                        className="demo-button demo-button-secondary !px-3 !py-1 text-sm"
                        disabled={!token || u._id === user?._id}
                        onClick={async () => {
                          if (!token) return
                          await setUserActive({ token, userId: u._id as never, isActive: !u.isActive })
                        }}
                      >
                        {u.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
