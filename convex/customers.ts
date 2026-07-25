import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
  resolveTenantFilter,
} from "./lib/permissions";
import { docWithMeta } from "./lib/serialize";

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    limit: v.optional(v.number()),
    page: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return { customers: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } };

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const limit = args.limit ?? 100;
    const page = args.page ?? 1;

    let customers;
    if (tenants === "all") {
      customers = await ctx.db.query("customers").order("desc").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("customers")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .order("desc")
            .collect(),
        ),
      );
      customers = batches
        .flat()
        .sort((a, b) => b._creationTime - a._creationTime);
    }

    const total = customers.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paged = customers.slice((page - 1) * limit, page * limit);

    return {
      customers: paged.map((c) => docWithMeta(c)),
      pagination: { page, limit, total, totalPages },
    };
  },
});

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    fullName: v.string(),
    phone: v.string(),
    city: v.optional(v.string()),
    address1: v.string(),
    address2: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }

    const existing = await ctx.db
      .query("customers")
      .withIndex("by_tenant_phone", (q) =>
        q.eq("tenantId", args.tenantId).eq("phone", args.phone),
      )
      .unique();
    if (existing) throw new Error("Customer with this phone already exists");

    const id = await ctx.db.insert("customers", args);
    return { id };
  },
});

export const update = mutation({
  args: {
    customerId: v.id("customers"),
    fullName: v.optional(v.string()),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
    address1: v.optional(v.string()),
    address2: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const customer = await ctx.db.get(args.customerId);
    if (!customer) throw new Error("Customer not found");
    if (!canAccessTenant(me, customer.tenantId)) {
      throw new Error("Forbidden");
    }

    const { customerId, ...patch } = args;
    await ctx.db.patch(customerId, patch);
    return { ok: true };
  },
});

export const get = query({
  args: { customerId: v.id("customers") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const customer = await ctx.db.get(args.customerId);
    if (!customer) return null;
    if (!canAccessTenant(me, customer.tenantId)) {
      throw new Error("Forbidden");
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_customer", (q) => q.eq("customerId", customer._id))
      .collect();

    return {
      ...docWithMeta(customer),
      orders: orders.map((o) => docWithMeta(o)),
    };
  },
});
