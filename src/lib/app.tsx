import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { ConvexReactClient } from 'convex/react'
import { useAction, useMutation, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'

const convexUrl =
  import.meta.env.VITE_CONVEX_URL ?? 'https://placeholder.convex.cloud'

export const convexClient = new ConvexReactClient(convexUrl)
export const convexConfigured = Boolean(import.meta.env.VITE_CONVEX_URL)

export type AuthUser = {
  _id: string
  name: string
  email: string | null
  phone?: string | null
  usesPin?: boolean
  isLocked?: boolean
  role: 'ADMIN' | 'ORGANIZER' | 'REGISTRAR' | 'HELPER'
  isActive: boolean
  createdAt: number
}

type AuthState = {
  token: string | null
  user: AuthUser | null
  /** false while we're still reading localStorage / validating the session. */
  ready: boolean
  /** `identifier` is an email (admins) or a phone number (team members); `secret` is the password or PIN. */
  login: (identifier: string, secret: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  token: null,
  user: null,
  ready: false,
  login: async () => {},
  logout: async () => {},
})

const STORAGE_KEY = 'wedding-session-token'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [tokenLoaded, setTokenLoaded] = useState(false)
  const loginAction = useAction(api.auth.login)
  const logoutMutation = useMutation(api.auth.logout)

  useEffect(() => {
    try {
      setToken(window.localStorage.getItem(STORAGE_KEY))
    } catch {
      setToken(null)
    }
    setTokenLoaded(true)
  }, [])

  const me = useQuery(api.auth.me, token ? { token } : 'skip') as AuthUser | null | undefined

  const login = useCallback(
    async (identifier: string, secret: string) => {
      const result = await loginAction({ identifier, secret })
      setToken(result.token)
      try {
        window.localStorage.setItem(STORAGE_KEY, result.token)
      } catch {
        /* private mode — session lives in memory */
      }
    },
    [loginAction],
  )

  const logout = useCallback(async () => {
    if (token) {
      try {
        await logoutMutation({ token })
      } catch {
        /* session may already be gone */
      }
    }
    setToken(null)
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }, [token, logoutMutation])

  const value = useMemo<AuthState>(
    () => ({
      token,
      user: me ?? null,
      ready: tokenLoaded && (!token || me !== undefined),
      login,
      logout,
    }),
    [token, me, tokenLoaded, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  return useContext(AuthContext)
}

export const ATTENDING_FOR_OPTIONS = [
  { value: 'BRIDE', label: 'Akosua (Bride)' },
  { value: 'GROOM', label: 'Yaw (Groom)' },
  { value: 'BRIDE_FAMILY', label: "Akosua's Family" },
  { value: 'GROOM_FAMILY', label: "Yaw's Family" },
] as const

export type AttendingFor = 'BRIDE' | 'GROOM' | 'BOTH' | 'BRIDE_FAMILY' | 'GROOM_FAMILY' | 'FRIEND' | 'OTHER'
export type GuestRegistrationType = 'INDIVIDUAL' | 'GROUP'

const LEGACY_ATTENDING_FOR_LABELS: Partial<Record<AttendingFor, string>> = {
  BOTH: 'Here for the Couple',
  FRIEND: 'Friend',
  OTHER: 'Other relative / guest',
}

export function attendingForLabel(value: string): string {
  return ATTENDING_FOR_OPTIONS.find((o) => o.value === value)?.label
    ?? LEGACY_ATTENDING_FOR_LABELS[value as AttendingFor]
    ?? value
}

export function guestAttendingForList(guest: { attendingFor: string; attendingForList?: string[] }): AttendingFor[] {
  if (guest.attendingForList && guest.attendingForList.length > 0) {
    return Array.from(new Set(guest.attendingForList)) as AttendingFor[]
  }
  if (guest.attendingFor === 'BOTH') return ['BRIDE', 'GROOM']
  return [guest.attendingFor as AttendingFor]
}

export function attendingForLabels(guest: { attendingFor: string; attendingForList?: string[] }): string {
  if (guest.attendingForList && guest.attendingForList.length > 0) {
    return Array.from(new Set(guest.attendingForList)).map(attendingForLabel).join(', ')
  }
  return attendingForLabel(guest.attendingFor)
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function formatMoney(amount: number, currency = 'GHS'): string {
  return `${currency} ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return 'Something went wrong. Please try again.'
}
