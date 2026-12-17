import { v } from 'convex/values'
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from './_generated/server'
import { internal } from './_generated/api'
import { assignableUserRole, userRole } from './schema'
import type { Doc, Id } from './_generated/dataModel'

const SESSION_MS = 7 * 24 * 60 * 60 * 1000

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

export function publicUser(user: Doc<'users'>) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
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

export const getUserByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    return await ctx.db
      .query('users')
      .withIndex('by_email', (q) => q.eq('email', email.toLowerCase().trim()))
      .unique()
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
    email: v.string(),
    passwordHash: v.string(),
    salt: v.string(),
    role: userRole,
  },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase().trim()
    const existing = await ctx.db
      .query('users')
      .withIndex('by_email', (q) => q.eq('email', email))
      .unique()
    if (existing) throw new Error('An account with that email already exists.')
    const id = await ctx.db.insert('users', {
      name: args.name,
      email,
      passwordHash: args.passwordHash,
      salt: args.salt,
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

/** Log in with email + password. Returns a session token for the client to store. */
export const login = action({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, { email, password }): Promise<{ token: string; user: ReturnType<typeof publicUser> }> => {
    const user: Doc<'users'> | null = await ctx.runQuery(internal.auth.getUserByEmail, { email })
    if (!user || !user.isActive) throw new Error('Invalid email or password.')
    const hash = await hashPassword(password, user.salt)
    if (hash !== user.passwordHash) throw new Error('Invalid email or password.')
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

/** Admin: create an ADMIN, ORGANIZER, or REGISTRAR account. */
export const createUser = action({
  args: {
    token: v.string(),
    name: v.string(),
    email: v.string(),
    password: v.string(),
    role: assignableUserRole,
  },
  handler: async (ctx, args): Promise<{ id: Id<'users'> }> => {
    const caller = await ctx.runQuery(internal.auth.getUserByToken, {
      token: args.token,
    })
    if (!caller || caller.role !== 'ADMIN') throw new Error('Admins only.')
    if (args.password.length < 6) {
      throw new Error('Password must be at least 6 characters.')
    }
    const salt = randomHex(16)
    const passwordHash = await hashPassword(args.password, salt)
    const id = await ctx.runMutation(internal.auth.insertUser, {
      name: args.name,
      email: args.email,
      passwordHash,
      salt,
      role: args.role,
    })
    return { id }
  },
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
    if (args.newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.')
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
    await ctx.db.patch(userId, { isActive })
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
    await ctx.db.patch(userId, { role })
    return true
  },
})
