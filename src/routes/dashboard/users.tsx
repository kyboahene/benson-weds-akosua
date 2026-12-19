import { useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useAction, useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { errorMessage, useAuth } from '../../lib/app'
import { ROLE_OPTIONS, roleLabel } from '../../lib/permissions'
import { EmptyState, Pagination, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { Plus, UserCheck, UserMinus } from '../../components/icons'
import { Button, Input, Modal, Select } from '../../components/ui'

export const Route = createFileRoute('/dashboard/users')({ component: UsersPage })

function UsersPage() {
  const { token, user } = useAuth()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const users = useQuery(api.auth.listUsers, token && user?.role === 'ADMIN' ? { token } : 'skip') as any
  const createUser = useAction(api.auth.createUser)
  const setUserActive = useMutation(api.auth.setUserActive)
  const setUserRole = useMutation(api.auth.setUserRole)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'ADMIN' | 'ORGANIZER' | 'REGISTRAR'>('REGISTRAR')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const userRows = users ?? []
  const { page, setPage, pageCount, pageSize, total, items: pageUsers } = usePageSlice(userRows)

  if (user && user.role !== 'ADMIN') {
    return <div className="demo-alert">Team users are managed by admins only.</div>
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (!token) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await createUser({ token, name, email: email.trim(), password, role })
      setNotice(`${roleLabel(role)} account created for ${email.trim()}. Share the password securely (not SMS).`)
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

  async function onChangeRole(userId: string, nextRole: 'ADMIN' | 'ORGANIZER' | 'REGISTRAR') {
    if (!token) return
    setError(null)
    setNotice(null)
    try {
      await setUserRole({ token, userId: userId as never, role: nextRole })
      setNotice('Team member role updated.')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-title mb-1 text-4xl font-semibold">Team Users</h1>
        </div>
        <Button type="button" onClick={() => { setError(null); setNotice(null); setModalOpen(true) }}>
          <Plus size={16} /> Add team member
        </Button>
      </div>

      {notice ? <div className="demo-alert mb-4">{notice}</div> : null}
      {error && !modalOpen ? <div className="demo-alert demo-alert-danger mb-4">{error}</div> : null}

      <Modal
        open={modalOpen}
        title="Add a team member"
        description="Choose the access level that fits each person’s wedding-day responsibilities."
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
            <div className="block">
              <span className="mb-1.5 block text-sm font-bold">Role *</span>
              <Select label="Role"
                value={role}
                onChange={(value) => setRole(value as typeof role)}
                options={ROLE_OPTIONS.map((option) => ({ ...option }))}
              />
            </div>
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
          <TableSkeleton headers={['Name', 'Email', 'Role', 'Status', '']} rows={6} />
        ) : (
          userRows.length === 0 ? <EmptyState>No team accounts yet.</EmptyState> : (
            <>
              <ResponsiveTable label="Team users" headers={['Name', 'Email', 'Role', 'Status', '']}>
                    {pageUsers.map((u: any) => (
                      <tr role="row" key={u._id}>
                        <TableCell><strong>{u.name}</strong></TableCell>
                        <TableCell label="Email">{u.email}</TableCell>
                        <TableCell label="Role"><Select label={`Role for ${u.name}`}
                          value={u.role === 'HELPER' ? 'REGISTRAR' : u.role}
                          onChange={(value) => void onChangeRole(u._id, value as 'ADMIN' | 'ORGANIZER' | 'REGISTRAR')}
                          options={ROLE_OPTIONS.map((option) => ({ ...option }))}
                          disabled={!token || u._id === user?._id}
                        /></TableCell>
                        <TableCell label="Status">{u.isActive ? 'Active' : 'Deactivated'}</TableCell>
                        <TableCell>
                          <button
                            type="button"
                            className="icon-action"
                            aria-label={u.isActive ? `Deactivate ${u.name}` : `Reactivate ${u.name}`}
                            title={u.isActive ? 'Deactivate' : 'Reactivate'}
                            disabled={!token || u._id === user?._id}
                            onClick={async () => {
                              if (!token) return
                              await setUserActive({ token, userId: u._id as never, isActive: !u.isActive })
                            }}
                          >
                            {u.isActive ? <UserMinus size={20} /> : <UserCheck size={20} />}
                          </button>
                        </TableCell>
                      </tr>
                    ))}
                  </ResponsiveTable>
              <Pagination page={page} pageCount={pageCount} total={total} pageSize={pageSize} onPageChange={setPage} />
            </>
          )
        )}
      </section>
    </div>
  )
}
