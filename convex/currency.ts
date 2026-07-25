import { v } from "convex/values";
import { query } from "./_generated/server";
import { getAdminUser, resolveTenantFilter } from "./lib/permissions";
import { Id } from "./_generated/dataModel";

export const get = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);

    let tenant;
    if (tenants === "all") {
      if (args.tenantId) {
        tenant = await ctx.db.get(args.tenantId);
      } else {
        const all = await ctx.db.query("tenants").collect();
        if (all.length === 0) return null;
        tenant = all[0];
      }
    } else {
      tenant = await ctx.db.get(tenants[0]);
    }

    if (!tenant) return null;

    return {
      currency: tenant.currency,
      currencySymbol: tenant.currencySymbol ?? "DH",
      currencyPosition: tenant.currencyPosition,
      locale: tenant.locale,
      tenantId: tenant._id,
      id: tenant._id,
    };
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    if (me.role === "SUPER_ADMIN") {
      const all = await ctx.db.query("tenants").collect();
      return all.map((t) => ({
        id: t._id,
        tenantId: t._id,
        name: t.name,
        slug: t.slug,
        currency: t.currency,
        currencySymbol: t.currencySymbol ?? "DH",
        currencyPosition: t.currencyPosition,
        locale: t.locale,
      }));
    }

    const ids = new Set<string>();
    if (me.tenantId) ids.add(me.tenantId);
    for (const id of me.assignedProjectIds ?? []) {
      ids.add(id);
    }

    const rows = await Promise.all(
      [...ids].map(async (id) => {
        const t = await ctx.db.get(id as Id<"tenants">);
        if (!t) return null;
        return {
          id: t._id,
          tenantId: t._id,
          name: t.name,
          slug: t.slug,
          currency: t.currency,
          currencySymbol: t.currencySymbol ?? "DH",
          currencyPosition: t.currencyPosition,
          locale: t.locale,
        };
      }),
    );

    return rows.filter(Boolean);
  },
});
