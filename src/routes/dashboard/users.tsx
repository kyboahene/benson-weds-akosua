import { useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useAction, useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { errorMessage, useAuth } from '../../lib/app'
import { ROLE_OPTIONS } from '../../lib/permissions'
import { EmptyState, Pagination, TableSkeleton, usePageSlice, ResponsiveTable, TableCell } from '../../components/dashboard-ui'
import { Plus, Refresh, UserCheck, UserMinus } from '../../components/icons'
import { Button, Input, Modal, Select } from '../../components/ui'

type SmsOutcome = { status: 'SENT' | 'MOCK' | 'FAILED'; detail: string } | null

function smsSummary(sms: SmsOutcome, phone: string, what: 'PIN' | 'password'): string {
  if (!sms) return ''
  if (sms.status === 'SENT') return `The ${what} was texted to ${phone}.`
  if (sms.status === 'MOCK') return `Test mode: no text went out. Give them the ${what} yourself.`
  return `The text did not go through (${sms.detail}). Give them the ${what} yourself.`
}

export const Route = createFileRoute('/dashboard/users')({ component: UsersPage })

function UsersPage() {
  const { token, user } = useAuth()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const users = useQuery(api.auth.listUsers, token && user?.role === 'ADMIN' ? { token } : 'skip') as any
  const createUser = useAction(api.auth.createUser)
  const resetPin = useAction(api.auth.resetPin)
  const setUserActive = useMutation(api.auth.setUserActive)
  const setUserRole = useMutation(api.auth.setUserRole)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [issuedPin, setIssuedPin] = useState<{ name: string; phone: string; pin: string; sms: SmsOutcome } | null>(null)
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
      const result = await createUser(
        role === 'ADMIN'
          ? { token, name, role, email: email.trim(), password, phone: phone.trim() || undefined }
          : { token, name, role, phone: phone.trim(), email: email.trim() || undefined },
      )
      if (result.pin) setIssuedPin({ name, phone: phone.trim(), pin: result.pin, sms: result.sms })
      else setNotice(`Admin account created for ${email.trim()}. ${smsSummary(result.sms, phone.trim(), 'password')}`)
      setName('')
      setEmail('')
      setPhone('')
      setPassword('')
      setModalOpen(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function onResetPin(u: { _id: string; name: string; phone: string | null }) {
    if (!token) return
    if (!window.confirm(`Give ${u.name} a new PIN? Their old PIN stops working and any lock is cleared.`)) return
    setError(null)
    setNotice(null)
    try {
      const result = await resetPin({ token, userId: u._id as never })
      setIssuedPin({ name: u.name, phone: u.phone ?? '', pin: result.pin, sms: result.sms })
    } catch (err) {
      setError(errorMessage(err))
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
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={onSubmit}>
          <div className="grid gap-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">Full name *</span>
              <Input autoFocus required value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <div className="block">
              <span className="mb-1.5 block text-sm font-bold">Role *</span>
              <Select label="Role"
                value={role}
                onChange={(value) => setRole(value as typeof role)}
                options={ROLE_OPTIONS.map((option) => ({ ...option }))}
              />
            </div>
            {role === 'ADMIN' ? (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-bold">Email *</span>
                  <Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-bold">Password * (min. 8 characters)</span>
                  <Input type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-bold">Phone number (optional)</span>
                  <Input type="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0244 000 000" />
                  <span className="mt-1.5 block text-sm text-[var(--sea-ink-soft)]">If you add one, we text them the email and password.</span>
                </label>
              </>
            ) : (
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold">Phone number *</span>
                <Input type="tel" inputMode="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0244 000 000" />
                <span className="mt-1.5 block text-sm text-[var(--sea-ink-soft)]">They sign in with this number and a 6-digit PIN. We make the PIN and text it to them when you save.</span>
              </label>
            )}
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

      <Modal
        open={Boolean(issuedPin)}
        title={issuedPin ? `PIN for ${issuedPin.name}` : ''}
        description="Shown once. We also text it to them. Keep this as a backup."
        onClose={() => setIssuedPin(null)}
      >
        {issuedPin ? (
          <div>
            <p className="m-0 text-center text-5xl font-bold tracking-[0.25em] text-[#17263F]" aria-label={`PIN ${issuedPin.pin.split('').join(' ')}`}>
              {issuedPin.pin}
            </p>
            <p className={`mt-4 text-center text-sm font-semibold ${issuedPin.sms?.status === 'FAILED' ? 'text-[#9b2c2c]' : 'text-[#17263F]'}`}>
              {smsSummary(issuedPin.sms, issuedPin.phone, 'PIN')}
            </p>
            <p className="mt-2 text-center text-sm text-[var(--sea-ink-soft)]">
              They sign in at the login page with {issuedPin.phone ? <strong>{issuedPin.phone}</strong> : 'their phone number'} and this PIN. After 5 wrong tries the account locks for 15 minutes.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => void navigator.clipboard?.writeText(issuedPin.pin)}>Copy PIN</Button>
              <Button type="button" onClick={() => setIssuedPin(null)}>Done</Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <section className="demo-panel">
        <h2 className="demo-section-title mb-3">Existing accounts</h2>
        {!users ? (
          <TableSkeleton headers={['Name', 'Sign-in', 'Role', 'Status', '']} rows={6} />
        ) : (
          userRows.length === 0 ? <EmptyState>No team accounts yet.</EmptyState> : (
            <>
              <ResponsiveTable label="Team users" headers={['Name', 'Sign-in', 'Role', 'Status', '']}>
                    {pageUsers.map((u: any) => (
                      <tr role="row" key={u._id}>
                        <TableCell><strong>{u.name}</strong></TableCell>
                        <TableCell label="Sign-in">
                          {u.usesPin ? u.phone : u.email}
                          <div className="text-sm text-[var(--sea-ink-soft)]">{u.usesPin ? 'Phone + PIN' : 'Email + password'}</div>
                        </TableCell>
                        <TableCell label="Role"><Select label={`Role for ${u.name}`}
                          value={u.role === 'HELPER' ? 'REGISTRAR' : u.role}
                          onChange={(value) => void onChangeRole(u._id, value as 'ADMIN' | 'ORGANIZER' | 'REGISTRAR')}
                          options={ROLE_OPTIONS.map((option) => ({ ...option }))}
                          disabled={!token || u._id === user?._id}
                        /></TableCell>
                        <TableCell label="Status">{!u.isActive ? 'Deactivated' : u.isLocked ? 'Locked (too many wrong tries)' : 'Active'}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {u.usesPin ? (
                            <button
                              type="button"
                              className="icon-action"
                              aria-label={`New PIN for ${u.name}`}
                              title="New PIN (also unlocks)"
                              onClick={() => void onResetPin(u)}
                            >
                              <Refresh size={20} />
                            </button>
                          ) : null}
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
