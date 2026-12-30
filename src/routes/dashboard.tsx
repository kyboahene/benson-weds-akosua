import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'
import { useAuth } from '../lib/app'
import { canAccessDashboardPath, roleLabel } from '../lib/permissions'
import { DashboardBrandLoader } from '../components/dashboard-ui'
import { Account, Calendar, ChevronDown, Gift, Home, Logout, Messages, More, QrCode, Settings, Tag, UserPlus, Users, Vendors, Wallet } from '../components/icons'
import { Button, Modal } from '../components/ui'

export const Route = createFileRoute('/dashboard')({ component: DashboardLayout })

const NAV_GROUPS = [
  { label: '', items: [{ to: '/dashboard', label: 'Overview', icon: Home, exact: true }] },
  { label: 'Guests', items: [
    { to: '/dashboard/guests', label: 'Guest list', icon: Users },
    { to: '/dashboard/groups', label: 'Groups', icon: Tag },
    { to: '/dashboard/gifts', label: 'Gifts', icon: Gift },
    { to: '/dashboard/messages', label: 'SMS messages', icon: Messages },
    { to: '/dashboard/qr', label: 'Guest QR code', icon: QrCode },
  ] },
  { label: 'Wedding plans', items: [
    { to: '/dashboard/planning', label: 'Tasks & schedule', icon: Calendar },
    { to: '/dashboard/vendors', label: 'Vendors', icon: Vendors },
    { to: '/dashboard/budget', label: 'Budget', icon: Wallet },
  ] },
  { label: 'Administration', items: [
    { to: '/dashboard/settings', label: 'Settings & programme', icon: Settings },
    { to: '/dashboard/users', label: 'Team users', icon: UserPlus },
  ] },
] as const

// Tab bar candidates in priority order. Only pages the role can open are used, at most four.
const PHONE_LINKS = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/dashboard/guests', label: 'Guests', icon: Users },
  { to: '/dashboard/gifts', label: 'Gifts', icon: Gift },
  { to: '/dashboard/planning', label: 'Plan', icon: Calendar },
  { to: '/dashboard/qr', label: 'QR code', icon: QrCode },
] as const

const EDITOR_PARENT: Record<string, string> = {
  '/dashboard/guest-form': '/dashboard/guests',
  '/dashboard/gift-form': '/dashboard/gifts',
  '/dashboard/message-form': '/dashboard/messages',
}

function DashboardLayout() {
  const { token, user, ready, logout } = useAuth()
  const [mobileNav, setMobileNav] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  useEffect(() => {
    setMobileNav(false)
  }, [pathname])

  useEffect(() => {
    const sidebar = window.matchMedia('(min-width: 64rem)')
    const closeMenu = () => {
      if (sidebar.matches) setMobileNav(false)
    }
    sidebar.addEventListener('change', closeMenu)
    return () => sidebar.removeEventListener('change', closeMenu)
  }, [])

  if (!ready) {
    return <DashboardBrandLoader />
  }
  if (!token || !user) return <Navigate to="/login" replace />

  if (!canAccessDashboardPath(user.role, pathname)) return <Navigate to="/dashboard" replace />

  const groups = NAV_GROUPS.map(({ label, items }) => ({
    label,
    items: [...items].filter((item) => canAccessDashboardPath(user.role, item.to)),
  })).filter((group) => group.items.length > 0)
  const currentPage = EDITOR_PARENT[pathname] ?? pathname.replace(/\/$/, '')
  const activePage = groups.flatMap((group) => group.items).find((item) => item.to === currentPage)
  const phoneLinks = PHONE_LINKS.filter(({ to }) => canAccessDashboardPath(user.role, to)).slice(0, 4)
  // Pages that do not fit in the tab bar. With none left, the last tab is just the account sheet (no "More").
  const hasOverflow = groups.flatMap((group) => group.items).some((item) => !phoneLinks.some(({ to }) => to === item.to))

  const navigation = () => groups.map(({ label, items }) => (
    <div className="dashboard-nav-group" key={label}>
      {label ? <p>{label}</p> : null}
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className="dashboard-nav-link"
          activeOptions={{ exact: 'exact' in item && item.exact }}
          onClick={() => setMobileNav(false)}
        >
          <item.icon size={17} aria-hidden="true" /> {item.label}
        </Link>
      ))}
    </div>
  ))

  return (
    <div className="app-light flex min-h-dvh">
      <a className="dashboard-skip no-print" href="#dashboard-content">Skip to content</a>
      <aside className="wedding-sidebar no-print sticky top-0 hidden h-dvh w-56 shrink-0 flex-col text-white lg:flex">
        <div className="dashboard-brand">
          <span aria-hidden="true">Y&amp;A</span>
          <p>Yaw &amp; Akosua</p>
        </div>
        <nav aria-label="Dashboard" className="dashboard-nav">{navigation()}</nav>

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

      <div className="min-w-0 flex-1">
        <header className="wedding-mobile-header no-print sticky top-0 z-20 hidden text-white sm:block lg:hidden">
          <div className="dashboard-mobile-bar">
            <button type="button" className="dashboard-mobile-trigger" aria-label={`Dashboard menu, ${activePage?.label ?? 'current page'}`} aria-expanded={mobileNav} aria-haspopup="dialog" onClick={() => setMobileNav(true)}>
              <span>{activePage?.label ?? 'Dashboard'}</span><ChevronDown size={17} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Log out" className="dashboard-mobile-trigger" onClick={() => setShowLogoutConfirm(true)}><Logout size={18} /></button>
          </div>
        </header>

        <main id="dashboard-content" tabIndex={-1} className="dashboard-content">
          <Outlet />
        </main>
      </div>

      <nav aria-label="Dashboard shortcuts" className="dashboard-phone-nav no-print">
        {phoneLinks.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: true }}
            aria-current={currentPage === to ? 'page' : undefined}
            data-current={currentPage === to}
          >
            <Icon size={21} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
        <button type="button" aria-label={hasOverflow ? 'More dashboard pages' : 'Account'} aria-expanded={mobileNav} aria-haspopup="dialog" data-current={hasOverflow && !phoneLinks.some(({ to }) => to === currentPage)} onClick={() => setMobileNav(true)}>
          {hasOverflow ? <More size={21} aria-hidden="true" /> : <Account size={21} aria-hidden="true" />}
          <span>{hasOverflow ? 'More' : 'Account'}</span>
        </button>
      </nav>

      <Modal open={mobileNav} title={hasOverflow ? 'Dashboard menu' : 'Account'} onClose={() => setMobileNav(false)}>
        {hasOverflow ? <nav className="dashboard-menu-links" aria-label="All dashboard pages">{navigation()}</nav> : null}
        <div className={hasOverflow ? 'dashboard-menu-footer' : 'dashboard-menu-footer dashboard-menu-footer-solo'}>
          <span><strong>{user.name}</strong><small>{roleLabel(user.role)}</small></span>
          <Button type="button" variant="outline" onClick={() => { setMobileNav(false); setShowLogoutConfirm(true) }}>
            <Logout size={17} aria-hidden="true" /> Log out
          </Button>
        </div>
      </Modal>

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
