import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
  resolveTenantFilter,
} from "./lib/permissions";
import { maskSecret, OZON_PROVIDER, parseCityMapJson } from "./lib/ozon";
import { DEFAULT_OZON_CITY_MAP } from "./lib/ozonCityMapData";
import { Doc } from "./_generated/dataModel";

const PROVIDERS = [
  {
    id: OZON_PROVIDER,
    name: "Ozon Express",
    description:
      "Moroccan COD courier — create colis and follow parcel status automatically.",
    docsUrl: "https://api.ozonexpress.ma",
    citiesUrl: "https://api.ozonexpress.ma/cities",
  },
  {
    id: "coming_soon_amana",
    name: "Amana",
    description: "Coming soon — Barid Al-Maghrib / Amana delivery.",
    docsUrl: null,
    citiesUrl: null,
    comingSoon: true,
  },
  {
    id: "coming_soon_cathedis",
    name: "Cathedis",
    description: "Coming soon — Cathedis delivery network.",
    docsUrl: null,
    citiesUrl: null,
    comingSoon: true,
  },
] as const;

function isSameAsDefaultMap(map: Record<string, string>): boolean {
  const defaultKeys = Object.keys(DEFAULT_OZON_CITY_MAP);
  const keys = Object.keys(map);
  if (keys.length !== defaultKeys.length) return false;
  for (const k of keys) {
    if (DEFAULT_OZON_CITY_MAP[k] !== map[k]) return false;
  }
  return true;
}

function publicIntegration(doc: Doc<"integrations">) {
  const cityMap = parseCityMapJson(doc.cityMapJson);
  return {
    id: doc._id,
    _id: doc._id,
    _creationTime: doc._creationTime,
    tenantId: doc.tenantId,
    provider: doc.provider,
    enabled: doc.enabled,
    customerId: doc.customerId,
    defaultCityId: doc.defaultCityId,
    storeName: doc.storeName,
    storePhone: doc.storePhone,
    lastError: doc.lastError,
    connectedAt: doc.connectedAt,
    cityMap,
    cityMapJson: doc.cityMapJson ?? null,
    apiKeyMasked: maskSecret(doc.apiKey),
    hasApiKey: Boolean(doc.apiKey),
    hasCustomerId: Boolean(doc.customerId),
    connected: Boolean(doc.enabled && doc.customerId && doc.apiKey),
  };
}

export const catalog = query({
  args: {},
  handler: async () => PROVIDERS,
});

export const listForTenant = query({
  args: { tenantId: v.optional(v.id("tenants")) },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return { providers: PROVIDERS, integrations: [] };

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    let tenantId =
      args.tenantId ??
      (tenants !== "all" && tenants.length === 1 ? tenants[0] : me.tenantId);

    if (!tenantId && tenants !== "all" && tenants[0]) {
      tenantId = tenants[0];
    }
    if (!tenantId) {
      const first = await ctx.db.query("tenants").take(1);
      tenantId = first[0]?._id;
    }
    if (!tenantId) {
      return { providers: PROVIDERS, integrations: [], tenantId: null };
    }
    if (!canAccessTenant(me, tenantId)) {
      throw new Error("Forbidden");
    }

    const rows = await ctx.db
      .query("integrations")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId!))
      .collect();

    return {
      providers: PROVIDERS,
      tenantId,
      integrations: rows.map(publicIntegration),
    };
  },
});

export const getOzonConfig = query({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me || !canAccessTenant(me, args.tenantId)) return null;
    const row = await ctx.db
      .query("integrations")
      .withIndex("by_tenant_provider", (q) =>
        q.eq("tenantId", args.tenantId).eq("provider", OZON_PROVIDER),
      )
      .unique();
    return row ? publicIntegration(row) : null;
  },
});

export const upsertOzon = mutation({
  args: {
    tenantId: v.id("tenants"),
    enabled: v.boolean(),
    customerId: v.optional(v.string()),
    apiKey: v.optional(v.string()),
    defaultCityId: v.optional(v.string()),
    cityMapJson: v.optional(v.string()),
    storeName: v.optional(v.string()),
    storePhone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }
    if (me.role === "AGENT") {
      throw new Error("Forbidden: admins only");
    }

    let cityMapJson: string | undefined = args.cityMapJson?.trim()
      ? args.cityMapJson.trim()
      : undefined;

    if (cityMapJson) {
      const parsed = parseCityMapJson(cityMapJson);
      if (!parsed) {
        throw new Error(
          'Invalid city map JSON. Example: {"Casablanca":"2174"}',
        );
      }
      // Built-in default map already ships in code — no need to store a huge copy.
      if (isSameAsDefaultMap(parsed)) {
        cityMapJson = undefined;
      } else {
        // Compact string storage (Unicode OK in string values; not in object keys)
        cityMapJson = JSON.stringify(parsed);
      }
    }

    const existing = await ctx.db
      .query("integrations")
      .withIndex("by_tenant_provider", (q) =>
        q.eq("tenantId", args.tenantId).eq("provider", OZON_PROVIDER),
      )
      .unique();

    const customerId = args.customerId?.trim() || existing?.customerId;
    const apiKey =
      args.apiKey?.trim() && args.apiKey.trim() !== "••••"
        ? args.apiKey.trim()
        : existing?.apiKey;

    if (args.enabled && (!customerId || !apiKey)) {
      throw new Error("Customer ID and API key are required to enable Ozon");
    }

    const patch = {
      enabled: args.enabled,
      customerId,
      apiKey,
      defaultCityId: args.defaultCityId?.trim() || existing?.defaultCityId,
      // Explicit clear when client sends default/empty; otherwise keep previous overrides
      cityMapJson:
        args.cityMapJson !== undefined
          ? cityMapJson
          : existing?.cityMapJson,
      storeName: args.storeName?.trim() || existing?.storeName,
      storePhone: args.storePhone?.trim() || existing?.storePhone,
      lastError: undefined as string | undefined,
      connectedAt:
        args.enabled && customerId && apiKey
          ? Date.now()
          : existing?.connectedAt,
    };

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...patch,
        // Convex: undefined in patch means leave unchanged — force clear when intended
        ...(args.cityMapJson !== undefined && cityMapJson === undefined
          ? { cityMapJson: undefined }
          : {}),
      });
      const updated = await ctx.db.get(existing._id);
      return publicIntegration(updated!);
    }

    const id = await ctx.db.insert("integrations", {
      tenantId: args.tenantId,
      provider: OZON_PROVIDER,
      enabled: patch.enabled,
      customerId: patch.customerId,
      apiKey: patch.apiKey,
      defaultCityId: patch.defaultCityId,
      cityMapJson: patch.cityMapJson,
      storeName: patch.storeName,
      storePhone: patch.storePhone,
      connectedAt: patch.connectedAt,
    });
    const doc = await ctx.db.get(id);
    return publicIntegration(doc!);
  },
});

export const disconnectOzon = mutation({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }
    if (me.role === "AGENT") {
      throw new Error("Forbidden: admins only");
    }
    const existing = await ctx.db
      .query("integrations")
      .withIndex("by_tenant_provider", (q) =>
        q.eq("tenantId", args.tenantId).eq("provider", OZON_PROVIDER),
      )
      .unique();
    if (!existing) return { ok: true };
    await ctx.db.patch(existing._id, {
      enabled: false,
      lastError: undefined,
    });
    return { ok: true };
  },
});
