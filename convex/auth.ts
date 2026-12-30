import { v } from 'convex/values'
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type ActionCtx,
} from './_generated/server'
import { internal } from './_generated/api'
import { assignableUserRole, userRole } from './schema'
import { normalizePhoneForSms, passwordMessage, pinMessage } from './sms'
import type { Doc, Id } from './_generated/dataModel'

const SESSION_MS = 7 * 24 * 60 * 60 * 1000
const MAX_FAILED_ATTEMPTS = 5
const LOCK_MS = 15 * 60 * 1000
const PIN_LENGTH = 6
const PIN_ITERATIONS = 100_000

export function randomHex(bytes = 24): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** PINs are short, so they get a deliberately slow hash (PBKDF2) to blunt offline guessing if data ever leaks. */
export async function hashPin(pin: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: PIN_ITERATIONS },
    key,
    256,
  )
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** A random 6-digit PIN, so nobody ends up with 123456. */
function generatePin(): string {
  const limit = 4_294_967_296 - (4_294_967_296 % 10 ** PIN_LENGTH) // reject the biased tail
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return String(buf[0] % 10 ** PIN_LENGTH).padStart(PIN_LENGTH, '0')
}

export function publicUser(user: Doc<'users'>) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email ?? null,
    phone: user.phone ?? null,
    usesPin: Boolean(user.pinHash),
    isLocked: (user.lockedUntil ?? 0) > Date.now(),
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  }
}

/** Resolve a session token to an active user, or null. Internal so actions can call it too. */
export const getUserByToken = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    if (!token) return null
    const session = await ctx.db
      .query('sessions')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (!session || session.expiresAt < Date.now()) return null
    const user = await ctx.db.get(session.userId)
    if (!user || !user.isActive) return null
    return user
  },
})

/** Find an account by email (contains "@") or by phone number. */
export const getUserByIdentifier = internalQuery({
  args: { identifier: v.string() },
  handler: async (ctx, { identifier }) => {
    const value = identifier.trim()
    if (value.includes('@')) {
      return await ctx.db
        .query('users')
        .withIndex('by_email', (q) => q.eq('email', value.toLowerCase()))
        .unique()
    }
    return await ctx.db
      .query('users')
      .withIndex('by_phone', (q) => q.eq('phone', normalizePhoneForSms(value)))
      .unique()
  },
})

/** Count a wrong attempt; the 5th in a row locks the account. Returns the lock time if now locked. */
export const recordFailedLogin = internalMutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId)
    if (!user) return null
    const failedAttempts = (user.failedAttempts ?? 0) + 1
    if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
      const lockedUntil = Date.now() + LOCK_MS
      await ctx.db.patch(userId, { failedAttempts: 0, lockedUntil })
      return lockedUntil
    }
    await ctx.db.patch(userId, { failedAttempts })
    return null
  },
})

export const clearFailedLogins = internalMutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    await ctx.db.patch(userId, { failedAttempts: 0, lockedUntil: undefined })
  },
})

export const createSession = internalMutation({
  args: { userId: v.id('users'), token: v.string() },
  handler: async (ctx, { userId, token }) => {
    const now = Date.now()
    await ctx.db.insert('sessions', {
      token,
      userId,
      createdAt: now,
      expiresAt: now + SESSION_MS,
    })
  },
})

export const insertUser = internalMutation({
  args: {
    name: v.string(),
    role: userRole,
    email: v.optional(v.string()),
    passwordHash: v.optional(v.string()),
    salt: v.optional(v.string()),
    phone: v.optional(v.string()),
    pinHash: v.optional(v.string()),
    pinSalt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const email = args.email?.toLowerCase().trim() || undefined
    if (email) {
      const existing = await ctx.db.query('users').withIndex('by_email', (q) => q.eq('email', email)).unique()
      if (existing) throw new Error('An account with that email already exists.')
    }
    if (args.phone) {
      const existing = await ctx.db.query('users').withIndex('by_phone', (q) => q.eq('phone', args.phone)).unique()
      if (existing) throw new Error('An account with that phone number already exists.')
    }
    const id = await ctx.db.insert('users', {
      name: args.name,
      email,
      passwordHash: args.passwordHash,
      salt: args.salt,
      phone: args.phone,
      pinHash: args.pinHash,
      pinSalt: args.pinSalt,
      role: args.role,
      isActive: true,
      createdAt: Date.now(),
    })
    return id as Id<'users'>
  },
})

/** Assert caller is logged in (any role). Returns the user. Used inside mutations/queries. */
export async function requireUser(
  ctx: { db: any },
  token: string,
): Promise<Doc<'users'>> {
  if (!token) throw new Error('Please log in.')
  const session = await ctx.db
    .query('sessions')
    .withIndex('by_token', (q: any) => q.eq('token', token))
    .unique()
  if (!session || session.expiresAt < Date.now()) {
    throw new Error('Session expired. Please log in again.')
  }
  const user = await ctx.db.get(session.userId)
  if (!user || !user.isActive) throw new Error('Account is not active.')
  return user as Doc<'users'>
}

export async function requireAdmin(
  ctx: { db: any },
  token: string,
): Promise<Doc<'users'>> {
  const user = await requireUser(ctx, token)
  if (user.role !== 'ADMIN') throw new Error('Admins only.')
  return user
}

/** Organizer work is available to organizers and admins, but not registrars. */
export async function requireOrganizer(
  ctx: { db: any },
  token: string,
): Promise<Doc<'users'>> {
  const user = await requireUser(ctx, token)
  if (user.role !== 'ADMIN' && user.role !== 'ORGANIZER') {
    throw new Error('Organizer access is required for this page.')
  }
  return user
}

/**
 * Log in. `identifier` is an email (admins, password) or a phone number (team members, 6-digit PIN).
 * 5 wrong attempts in a row lock the account for 15 minutes.
 */
export const login = action({
  args: { identifier: v.string(), secret: v.string() },
  handler: async (ctx, { identifier, secret }): Promise<{ token: string; user: ReturnType<typeof publicUser> }> => {
    const invalid = new Error('That sign-in did not work. Check the details and try again.')
    const user: Doc<'users'> | null = await ctx.runQuery(internal.auth.getUserByIdentifier, { identifier })
    if (!user || !user.isActive) throw invalid
    if ((user.lockedUntil ?? 0) > Date.now()) {
      const minutes = Math.ceil(((user.lockedUntil ?? 0) - Date.now()) / 60_000)
      throw new Error(`Too many wrong tries. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or ask an admin to reset your PIN.`)
    }
    const viaPhone = !identifier.includes('@')
    let ok = false
    if (viaPhone) {
      ok = Boolean(user.pinHash && user.pinSalt) && (await hashPin(secret.trim(), user.pinSalt!)) === user.pinHash
    } else {
      ok = Boolean(user.passwordHash && user.salt) && (await hashPassword(secret, user.salt!)) === user.passwordHash
    }
    if (!ok) {
      const lockedUntil = await ctx.runMutation(internal.auth.recordFailedLogin, { userId: user._id })
      if (lockedUntil) throw new Error('Too many wrong tries. This account is locked for 15 minutes.')
      throw invalid
    }
    await ctx.runMutation(internal.auth.clearFailedLogins, { userId: user._id })
    const token = randomHex(32)
    await ctx.runMutation(internal.auth.createSession, { userId: user._id, token })
    return { token, user: publicUser(user) }
  },
})

export const me = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    try {
      const user = await requireUser(ctx, token)
      return publicUser(user)
    } catch {
      return null
    }
  },
})

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const session = await ctx.db
      .query('sessions')
      .withIndex('by_token', (q) => q.eq('token', token))
      .unique()
    if (session) await ctx.db.delete(session._id)
    return true
  },
})

export type SmsOutcome = { status: 'SENT' | 'MOCK' | 'FAILED'; detail: string } | null

/** Text sign-in details to a team member. The SMS log keeps the fact of the send, not the PIN or password. */
async function sendCredentials(ctx: ActionCtx, to: string, content: string): Promise<SmsOutcome> {
  try {
    return await ctx.runAction(internal.sms.sendOne, { to, content, purpose: 'TEAM_CREDENTIALS', hideContent: true })
  } catch (error) {
    return { status: 'FAILED', detail: error instanceof Error ? error.message : 'Could not send the SMS.' }
  }
}

/**
 * Admin: create an account. Admins get an email + password. Everyone else gets a phone number and a
 * generated 6-digit PIN, returned once so the admin can pass it on.
 */
export const createUser = action({
  args: {
    token: v.string(),
    name: v.string(),
    role: assignableUserRole,
    email: v.optional(v.string()),
    password: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ id: Id<'users'>; pin: string | null; sms: SmsOutcome }> => {
    const caller = await ctx.runQuery(internal.auth.getUserByToken, { token: args.token })
    if (!caller || caller.role !== 'ADMIN') throw new Error('Admins only.')
    if (args.role === 'ADMIN') {
      if (!args.email?.trim()) throw new Error('Admins sign in with an email address.')
      if (!args.password || args.password.length < 8) throw new Error('An admin password needs at least 8 characters.')
      const salt = randomHex(16)
      const adminPhone = args.phone?.trim() ? normalizePhoneForSms(args.phone) : undefined
      if (adminPhone && adminPhone.length < 10) throw new Error('That phone number looks too short.')
      const id = await ctx.runMutation(internal.auth.insertUser, {
        name: args.name.trim(),
        role: args.role,
        email: args.email,
        passwordHash: await hashPassword(args.password, salt),
        salt,
        phone: adminPhone,
      })
      const sms = adminPhone
        ? await sendCredentials(ctx, adminPhone, passwordMessage(args.name, args.email.trim().toLowerCase(), args.password))
        : null
      return { id, pin: null, sms }
    }
    const phone = normalizePhoneForSms(args.phone ?? '')
    if (phone.length < 10) throw new Error('Enter a phone number for this team member.')
    const pin = generatePin()
    const pinSalt = randomHex(16)
    const id = await ctx.runMutation(internal.auth.insertUser, {
      name: args.name.trim(),
      role: args.role,
      email: args.email?.trim() || undefined,
      phone,
      pinHash: await hashPin(pin, pinSalt),
      pinSalt,
    })
    const sms = await sendCredentials(ctx, phone, pinMessage(args.name, phone, pin))
    return { id, pin, sms }
  },
})

export const setPin = internalMutation({
  args: { userId: v.id('users'), pinHash: v.string(), pinSalt: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.userId, {
      pinHash: args.pinHash,
      pinSalt: args.pinSalt,
      failedAttempts: 0,
      lockedUntil: undefined,
    })
  },
})

/** Admin: issue a new PIN (also unlocks the account). Returned once. Not available for admins. */
export const resetPin = action({
  args: { token: v.string(), userId: v.id('users') },
  handler: async (ctx, { token, userId }): Promise<{ pin: string; sms: SmsOutcome }> => {
    const caller = await ctx.runQuery(internal.auth.getUserByToken, { token })
    if (!caller || caller.role !== 'ADMIN') throw new Error('Admins only.')
    const target: Doc<'users'> | null = await ctx.runQuery(internal.auth.getUserById, { userId })
    if (!target) throw new Error('User not found.')
    if (target.role === 'ADMIN') throw new Error('Admins sign in with a password, not a PIN.')
    if (!target.phone) throw new Error('Add a phone number to this person before giving them a PIN.')
    const pin = generatePin()
    const pinSalt = randomHex(16)
    await ctx.runMutation(internal.auth.setPin, { userId, pinHash: await hashPin(pin, pinSalt), pinSalt })
    const sms = await sendCredentials(ctx, target.phone, pinMessage(target.name, target.phone, pin))
    return { pin, sms }
  },
})

export const getUserById = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => await ctx.db.get(userId),
})

export const updatePassword = internalMutation({
  args: { userId: v.id('users'), passwordHash: v.string(), salt: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.userId, {
      passwordHash: args.passwordHash,
      salt: args.salt,
    })
  },
})

/** Change your own password (used to rotate the seeded demo admin password). */
export const changePassword = action({
  args: {
    token: v.string(),
    currentPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, args): Promise<boolean> => {
    const caller = await ctx.runQuery(internal.auth.getUserByToken, {
      token: args.token,
    })
    if (!caller) throw new Error('Please log in.')
    if (!caller.passwordHash || !caller.salt) throw new Error('This account signs in with a PIN, not a password.')
    if (args.newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters.')
    }
    const currentHash = await hashPassword(args.currentPassword, caller.salt)
    if (currentHash !== caller.passwordHash) {
      throw new Error('Current password is wrong.')
    }
    const salt = randomHex(16)
    const passwordHash = await hashPassword(args.newPassword, salt)
    await ctx.runMutation(internal.auth.updatePassword, {
      userId: caller._id,
      passwordHash,
      salt,
    })
    return true
  },
})

export const listUsers = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireAdmin(ctx, token)
    const users = await ctx.db.query('users').order('asc').collect()
    return users.map(publicUser)
  },
})

export const setUserActive = mutation({
  args: { token: v.string(), userId: v.id('users'), isActive: v.boolean() },
  handler: async (ctx, { token, userId, isActive }) => {
    const caller = await requireAdmin(ctx, token)
    if (caller._id === userId && !isActive) {
      throw new Error('You cannot deactivate your own account.')
    }
    await ctx.db.patch(userId, { isActive, ...(isActive ? { failedAttempts: 0, lockedUntil: undefined } : {}) })
    return true
  },
})

export const setUserRole = mutation({
  args: { token: v.string(), userId: v.id('users'), role: assignableUserRole },
  handler: async (ctx, { token, userId, role }) => {
    const caller = await requireAdmin(ctx, token)
    if (caller._id === userId && role !== 'ADMIN') {
      throw new Error('You cannot remove your own admin access.')
    }
    const target = await ctx.db.get(userId)
    if (role === 'ADMIN' && target && !target.passwordHash) {
      throw new Error('Admins sign in with a password. Create a new admin account with an email and password instead.')
    }
    await ctx.db.patch(userId, { role })
    return true
  },
})
