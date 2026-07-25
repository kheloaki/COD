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
    activeOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const activeOnly = args.activeOnly ?? me.role === "AGENT";

    let warehouses;
    if (tenants === "all") {
      warehouses = await ctx.db.query("warehouses").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("warehouses")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .collect(),
        ),
      );
      warehouses = batches.flat();
    }

    if (activeOnly) {
      warehouses = warehouses.filter((w) => w.isActive);
    }

    return warehouses.map((w) => docWithMeta(w));
  },
});

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    name: v.string(),
    country: v.string(),
    city: v.string(),
    address: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }

    const id = await ctx.db.insert("warehouses", {
      tenantId: args.tenantId,
      name: args.name,
      country: args.country,
      city: args.city,
      address: args.address,
      isActive: args.isActive ?? true,
    });

    return { id };
  },
});

export const update = mutation({
  args: {
    warehouseId: v.id("warehouses"),
    name: v.optional(v.string()),
    country: v.optional(v.string()),
    city: v.optional(v.string()),
    address: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const warehouse = await ctx.db.get(args.warehouseId);
    if (!warehouse) throw new Error("Warehouse not found");
    if (!canAccessTenant(me, warehouse.tenantId)) {
      throw new Error("Forbidden");
    }

    const { warehouseId, ...patch } = args;
    await ctx.db.patch(warehouseId, patch);
    return { ok: true };
  },
});

export const get = query({
  args: { warehouseId: v.id("warehouses") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const warehouse = await ctx.db.get(args.warehouseId);
    if (!warehouse) return null;
    if (!canAccessTenant(me, warehouse.tenantId)) {
      throw new Error("Forbidden");
    }

    return docWithMeta(warehouse);
  },
});
