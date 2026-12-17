import { useState, type FormEvent } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { errorMessage, useAuth } from '../lib/app'
import { Button, FieldLabel, Input } from '../components/ui'

export const Route = createFileRoute('/login')({ component: LoginPage })

function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await login(email.trim(), password)
      await navigate({ to: '/dashboard' })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Couple photo */}
      <div className="relative hidden overflow-hidden lg:block">
        <img src="/couple.jpg" alt="" aria-hidden draggable={false} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()} className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-[50%_45%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d2247]/85 via-transparent to-[#0d2247]/30" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#e8c766]">10 · 01 · 2027</p>
          <p className="display-title mt-2 text-3xl font-semibold leading-snug">
            Benson &amp; Yeboah Wedding
          </p>
        </div>
      </div>

      {/* Form side */}
      <main className="flex items-center justify-center bg-[#eef1f8] px-4 py-14">
        <form onSubmit={onSubmit} className="w-full max-w-md">
          <h1 className="display-title mb-8 text-center text-4xl font-semibold text-[#16294d]">
            Login
          </h1>

          <div className="rounded-3xl border border-[#16294d]/10 bg-white p-6 sm:p-8">
            <div className="mb-5">
              <FieldLabel>Email</FieldLabel>
              <Input
                type="email"
                required
                value={email}
                onChange={(ev) => setEmail(ev.target.value)}
                placeholder="admin@wedding.local"
                autoComplete="username"
              />
            </div>
            <div className="mb-5">
              <FieldLabel>Password</FieldLabel>
              <Input
                type="password"
                required
                value={password}
                onChange={(ev) => setPassword(ev.target.value)}
                autoComplete="current-password"
              />
            </div>
            {error ? (
              <div className="mb-5 rounded-xl border border-[#b42318]/30 bg-[#b42318]/5 px-4 py-3 text-sm font-semibold text-[#b42318]" role="alert">
                {error}
              </div>
            ) : null}
            <Button type="submit" variant="gold" className="w-full !py-3.5 text-base" disabled={busy}>
              {busy ? 'Logging in…' : 'Log in'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  )
}
