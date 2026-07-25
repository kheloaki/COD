import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
  resolveTenantFilter,
} from "./lib/permissions";
import { withId } from "./lib/serialize";

function normalizeCityName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    activeOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return { cities: [], tenantId: null };

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    let tenantId =
      args.tenantId ??
      (tenants !== "all" && tenants.length === 1 ? tenants[0] : me.tenantId);
    if (!tenantId && tenants !== "all" && tenants[0]) tenantId = tenants[0];
    if (!tenantId) {
      const first = await ctx.db.query("tenants").take(1);
      tenantId = first[0]?._id;
    }
    if (!tenantId || !canAccessTenant(me, tenantId)) {
      return { cities: [], tenantId: null };
    }

    let cities = await ctx.db
      .query("deliveryCities")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId!))
      .collect();

    if (args.activeOnly) {
      cities = cities.filter((c) => c.isActive);
    }

    cities.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

    return {
      tenantId,
      cities: cities.map((c) => withId(c)),
    };
  },
});

export const resolveOzonId = query({
  args: {
    tenantId: v.id("tenants"),
    cityName: v.string(),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me || !canAccessTenant(me, args.tenantId)) return null;

    const name = normalizeCityName(args.cityName);
    if (!name) return null;

    const cities = await ctx.db
      .query("deliveryCities")
      .withIndex("by_tenant", (q) => q.eq("tenantId", args.tenantId))
      .collect();

    const exact = cities.find(
      (c) => c.isActive && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (exact?.ozonExpressCityId) {
      return {
        cityId: exact._id,
        name: exact.name,
        ozonExpressCityId: exact.ozonExpressCityId,
      };
    }

    return null;
  },
});

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    name: v.string(),
    ozonExpressCityId: v.optional(v.string()),
    deliveryFee: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) throw new Error("Forbidden");
    if (me.role === "AGENT") throw new Error("Forbidden: admins only");

    const name = normalizeCityName(args.name);
    if (!name) throw new Error("City name required");

    const existing = await ctx.db
      .query("deliveryCities")
      .withIndex("by_tenant_name", (q) =>
        q.eq("tenantId", args.tenantId).eq("name", name),
      )
      .unique();
    if (existing) throw new Error("City already exists for this store");

    const id = await ctx.db.insert("deliveryCities", {
      tenantId: args.tenantId,
      name,
      ozonExpressCityId: args.ozonExpressCityId?.trim() || undefined,
      deliveryFee: args.deliveryFee,
      isActive: true,
    });
    const doc = await ctx.db.get(id);
    return withId(doc!);
  },
});

export const update = mutation({
  args: {
    cityId: v.id("deliveryCities"),
    name: v.optional(v.string()),
    ozonExpressCityId: v.optional(v.union(v.string(), v.null())),
    deliveryFee: v.optional(v.union(v.number(), v.null())),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const city = await ctx.db.get(args.cityId);
    if (!city) throw new Error("City not found");
    if (!canAccessTenant(me, city.tenantId)) throw new Error("Forbidden");
    if (me.role === "AGENT") throw new Error("Forbidden: admins only");

    const patch: Record<string, unknown> = {};
    if (args.name !== undefined) {
      const name = normalizeCityName(args.name);
      if (!name) throw new Error("City name required");
      const clash = await ctx.db
        .query("deliveryCities")
        .withIndex("by_tenant_name", (q) =>
          q.eq("tenantId", city.tenantId).eq("name", name),
        )
        .unique();
      if (clash && clash._id !== city._id) {
        throw new Error("Another city already uses this name");
      }
      patch.name = name;
    }
    if (args.ozonExpressCityId !== undefined) {
      patch.ozonExpressCityId =
        args.ozonExpressCityId === null || args.ozonExpressCityId === ""
          ? undefined
          : args.ozonExpressCityId.trim();
    }
    if (args.deliveryFee !== undefined) {
      patch.deliveryFee =
        args.deliveryFee === null ? undefined : args.deliveryFee;
    }
    if (args.isActive !== undefined) patch.isActive = args.isActive;

    await ctx.db.patch(args.cityId, patch);
    const doc = await ctx.db.get(args.cityId);
    return withId(doc!);
  },
});

export const remove = mutation({
  args: { cityId: v.id("deliveryCities") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const city = await ctx.db.get(args.cityId);
    if (!city) throw new Error("City not found");
    if (!canAccessTenant(me, city.tenantId)) throw new Error("Forbidden");
    if (me.role === "AGENT") throw new Error("Forbidden: admins only");
    await ctx.db.delete(args.cityId);
    return { ok: true };
  },
});

/** Seed common Morocco cities for a tenant (skip existing names). */
export const seedMoroccoDefaults = mutation({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) throw new Error("Forbidden");
    if (me.role === "AGENT") throw new Error("Forbidden: admins only");

    const defaults: Array<{ name: string; ozonExpressCityId: string }> = [
      { name: "Casablanca", ozonExpressCityId: "2174" },
      { name: "Rabat", ozonExpressCityId: "1984" },
      { name: "Salé", ozonExpressCityId: "1982" },
      { name: "Marrakech", ozonExpressCityId: "199" },
      { name: "Fès", ozonExpressCityId: "127" },
      { name: "Tanger", ozonExpressCityId: "289" },
      { name: "Agadir", ozonExpressCityId: "37" },
      { name: "Meknès", ozonExpressCityId: "211" },
      { name: "Oujda", ozonExpressCityId: "229" },
      { name: "Témara", ozonExpressCityId: "1993" },
      { name: "Kenitra", ozonExpressCityId: "163" },
      { name: "Mohammedia", ozonExpressCityId: "217" },
    ];

    let created = 0;
    for (const row of defaults) {
      const existing = await ctx.db
        .query("deliveryCities")
        .withIndex("by_tenant_name", (q) =>
          q.eq("tenantId", args.tenantId).eq("name", row.name),
        )
        .unique();
      if (existing) continue;
      await ctx.db.insert("deliveryCities", {
        tenantId: args.tenantId,
        name: row.name,
        ozonExpressCityId: row.ozonExpressCityId,
        isActive: true,
      });
      created += 1;
    }
    return { created };
  },
});
