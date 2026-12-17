import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireAdmin, requireOrganizer } from './auth'
import { budgetCategory } from './schema'

export const listBudgetItems = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireOrganizer(ctx, token)
    const items = await ctx.db.query('budgetItems').withIndex('by_createdAt').order('desc').collect()
    return await Promise.all(items.map(async (item) => {
      const [payments, vendor] = await Promise.all([
        ctx.db.query('budgetPayments').withIndex('by_budgetItem', (q) => q.eq('budgetItemId', item._id)).collect(),
        item.vendorId ? ctx.db.get(item.vendorId) : null,
      ])
      return {
        ...item,
        vendorName: vendor?.name ?? null,
        payments: payments.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)),
        paidAmount: payments.reduce((total, payment) => total + payment.amount, 0),
      }
    }))
  },
})

export const createBudgetItem = mutation({
  args: {
    token: v.string(), name: v.string(), category: budgetCategory,
    estimatedAmount: v.number(), currency: v.string(), vendorId: v.optional(v.id('vendors')),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireOrganizer(ctx, args.token)
    if (args.estimatedAmount < 0) throw new Error('Estimated amount cannot be negative.')
    const now = Date.now()
    return await ctx.db.insert('budgetItems', {
      name: args.name.trim(), category: args.category, estimatedAmount: args.estimatedAmount,
      currency: args.currency.trim().toUpperCase(), vendorId: args.vendorId,
      notes: args.notes?.trim() || undefined, createdByUserId: user._id,
      createdAt: now, updatedAt: now,
    })
  },
})

export const updateBudgetItem = mutation({
  args: {
    token: v.string(), itemId: v.id('budgetItems'), name: v.string(), category: budgetCategory,
    estimatedAmount: v.number(), currency: v.string(), vendorId: v.optional(v.id('vendors')),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOrganizer(ctx, args.token)
    if (args.estimatedAmount < 0) throw new Error('Estimated amount cannot be negative.')
    await ctx.db.patch(args.itemId, {
      name: args.name.trim(), category: args.category, estimatedAmount: args.estimatedAmount,
      currency: args.currency.trim().toUpperCase(), vendorId: args.vendorId,
      notes: args.notes?.trim() || undefined, updatedAt: Date.now(),
    })
    return true
  },
})

export const deleteBudgetItem = mutation({
  args: { token: v.string(), itemId: v.id('budgetItems') },
  handler: async (ctx, { token, itemId }) => {
    await requireAdmin(ctx, token)
    const payments = await ctx.db.query('budgetPayments').withIndex('by_budgetItem', (q) => q.eq('budgetItemId', itemId)).collect()
    for (const payment of payments) await ctx.db.delete(payment._id)
    await ctx.db.delete(itemId)
    return true
  },
})

export const recordPayment = mutation({
  args: {
    token: v.string(), itemId: v.id('budgetItems'), amount: v.number(), paymentDate: v.string(),
    method: v.optional(v.string()), reference: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireOrganizer(ctx, args.token)
    const item = await ctx.db.get(args.itemId)
    if (!item) throw new Error('Budget item no longer exists.')
    if (args.amount <= 0) throw new Error('Payment amount must be greater than zero.')
    return await ctx.db.insert('budgetPayments', {
      budgetItemId: args.itemId, amount: args.amount, currency: item.currency,
      paymentDate: args.paymentDate, method: args.method?.trim() || undefined,
      reference: args.reference?.trim() || undefined, recordedByUserId: user._id, createdAt: Date.now(),
    })
  },
})

export const deletePayment = mutation({
  args: { token: v.string(), paymentId: v.id('budgetPayments') },
  handler: async (ctx, { token, paymentId }) => {
    await requireAdmin(ctx, token)
    await ctx.db.delete(paymentId)
    return true
  },
})
