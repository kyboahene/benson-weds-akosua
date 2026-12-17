import { useState } from 'react'
import { Link, Navigate, Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'
import { useAuth } from '../lib/app'
import { canAccessDashboardPath, roleLabel } from '../lib/permissions'
import { DashboardBrandLoader } from '../components/dashboard-ui'
import { Cake, Calendar, Gift, Home, Logout, MapPoint, Messages, QrCode, Settings, Tag, UserPlus, Users, Vendors, Wallet } from '../components/icons'
import { Button, Modal } from '../components/ui'

export const Route = createFileRoute('/dashboard')({ component: DashboardLayout })

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: Home, exact: true },
  { to: '/dashboard/guests', label: 'Guests', icon: Users },
  { to: '/dashboard/gifts', label: 'Gifts', icon: Gift },
  { to: '/dashboard/groups', label: 'Groups', icon: Tag },
  { to: '/dashboard/vendors', label: 'Vendors', icon: Vendors },
  { to: '/dashboard/planning', label: 'Planning', icon: Calendar },
  { to: '/dashboard/budget', label: 'Budget', icon: Wallet },
  { to: '/dashboard/cake', label: 'Cake & Design', icon: Cake },
  { to: '/dashboard/guest-logistics', label: 'Guest logistics', icon: MapPoint },
  { to: '/dashboard/messages', label: 'SMS Messages', icon: Messages },
  { to: '/dashboard/qr', label: 'QR Poster', icon: QrCode },
  { to: '/dashboard/settings', label: 'Settings & Programme', icon: Settings },
  { to: '/dashboard/users', label: 'Team Users', icon: UserPlus },
] as const

function DashboardLayout() {
  const { token, user, ready, logout } = useAuth()
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  if (!ready) {
    return <DashboardBrandLoader />
  }
  if (!token || !user) return <Navigate to="/login" replace />

  if (!canAccessDashboardPath(user.role, pathname)) return <Navigate to="/dashboard" replace />

  const navItems = NAV.filter((item) => canAccessDashboardPath(user.role, item.to))

  const navLink = (item: (typeof navItems)[number], mobile = false) =>
    mobile ? (
      <Link
        key={item.to}
        to={item.to}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/85 no-underline"
        activeProps={{ className: 'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#c9a227] bg-[#c9a227] px-3 py-1.5 text-xs font-bold text-[#16294d] no-underline', style: { color: '#16294d' } }}
        activeOptions={{ exact: 'exact' in item ? item.exact : false }}
      >
        <item.icon size={14} /> {item.label}
      </Link>
    ) : (
      <Link
        key={item.to}
        to={item.to}
        className="group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white/70 no-underline transition hover:bg-white/10 hover:text-white"
        activeProps={{ className: 'group flex items-center gap-3 rounded-xl bg-[#f3ead0] px-3.5 py-2.5 text-sm font-bold text-[#16294d] no-underline', style: { color: '#16294d' } }}
        activeOptions={{ exact: 'exact' in item ? item.exact : false }}
      >
        <item.icon size={17} className="shrink-0" /> {item.label}
      </Link>
    )

  return (
    <div className="app-light flex min-h-screen bg-[#eef1f8]">
      {/* Sidebar (desktop) */}
      <aside className="wedding-sidebar no-print sticky top-0 hidden h-screen w-68 shrink-0 flex-col text-white md:flex">
        <div className="border-b border-white/10 px-6 py-6">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#c9a227] font-serif text-lg font-bold text-[#e8c766]">
            B&amp;Y
          </div>
          <p className="display-title text-lg font-semibold leading-tight">Benson &amp; Yeboah</p>
          <p className="mt-0.5 text-xs text-white/65">A little love, a lot of planning</p>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">{navItems.map((item) => navLink(item))}</nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-3 px-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c9a227]/20 text-sm font-bold text-[#e8c766]">
              {user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{user.name}</p>
              <p className="text-xs uppercase tracking-wide text-[#e8c766]">{roleLabel(user.role)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-sm font-semibold text-white/75 transition hover:border-[#c9a227] hover:text-white"
          >
            <Logout size={15} /> Log out
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="wedding-mobile-header no-print sticky top-0 z-20 text-white md:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="display-title font-semibold">Benson &amp; Yeboah</p>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#c9a227]/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#e8c766]">
                {roleLabel(user.role)}
              </span>
              <button
                type="button"
                aria-label="Log out"
                onClick={() => setShowLogoutConfirm(true)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white/80 transition hover:border-[#c9a227] hover:text-white"
              >
                <Logout size={17} />
              </button>
            </div>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-4 pb-3">{navItems.map((item) => navLink(item, true))}</nav>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>

      <Modal
        open={showLogoutConfirm}
        title="Log out?"
        description="You'll need to sign in again to view the dashboard."
        onClose={() => setShowLogoutConfirm(false)}
      >
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setShowLogoutConfirm(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void logout().then(() => window.location.assign('/login'))}
          >
            Continue
          </Button>
        </div>
      </Modal>
    </div>
  )
}
