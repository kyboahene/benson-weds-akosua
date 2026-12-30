export type AppRole = 'ADMIN' | 'ORGANIZER' | 'REGISTRAR' | 'HELPER'

export function canonicalRole(role: string | null | undefined): Exclude<AppRole, 'HELPER'> | null {
  if (role === 'HELPER') return 'REGISTRAR'
  if (role === 'ADMIN' || role === 'ORGANIZER' || role === 'REGISTRAR') return role
  return null
}

export function roleLabel(role: string): string {
  const canonical = canonicalRole(role)
  if (canonical === 'ADMIN') return 'Admin'
  if (canonical === 'ORGANIZER') return 'Organizer'
  if (canonical === 'REGISTRAR') return 'Registrar'
  return role
}

const ROLE_PATHS: Record<'ORGANIZER' | 'REGISTRAR', string[]> = {
  ORGANIZER: [
    '/dashboard', '/dashboard/guests', '/dashboard/guest-form', '/dashboard/gifts',
    '/dashboard/gift-form', '/dashboard/groups', '/dashboard/vendors', '/dashboard/planning',
    '/dashboard/qr',
  ],
  REGISTRAR: [
    '/dashboard', '/dashboard/guests', '/dashboard/guest-form', '/dashboard/gifts',
    '/dashboard/gift-form', '/dashboard/qr',
  ],
}

export function canAccessDashboardPath(role: string | null | undefined, pathname: string): boolean {
  const canonical = canonicalRole(role)
  if (canonical === 'ADMIN') return true
  if (canonical !== 'ORGANIZER' && canonical !== 'REGISTRAR') return false
  const clean = pathname.replace(/\/+$/, '') || '/'
  // '/dashboard' is the overview page only. As a prefix it would match every page below it.
  return ROLE_PATHS[canonical].some((path) => clean === path || (path !== '/dashboard' && clean.startsWith(`${path}/`)))
}

export const ROLE_OPTIONS = [
  { value: 'REGISTRAR', label: 'Registrar' },
  { value: 'ORGANIZER', label: 'Organizer' },
  { value: 'ADMIN', label: 'Admin' },
] as const
