import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAdminUser, getCurrentUser, requireAdmin } from "./lib/permissions";
import { docWithMeta } from "./lib/serialize";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    if (me.role === "SUPER_ADMIN") {
      return (await ctx.db.query("tenants").collect()).map((t) =>
        docWithMeta(t),
      );
    }

    if (!me.tenantId) return [];
    const tenant = await ctx.db.get(me.tenantId);
    return tenant ? [docWithMeta(tenant)] : [];
  },
});

export const get = query({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const tenant = await ctx.db.get(args.tenantId);
    if (!tenant) return null;

    if (me.role !== "SUPER_ADMIN" && me.tenantId !== tenant._id) {
      const projects = me.assignedProjectIds ?? [];
      if (!projects.includes(tenant._id)) {
        throw new Error("Forbidden");
      }
    }

    return docWithMeta(tenant);
  },
});

export const create = mutation({
  args: {
    slug: v.string(),
    name: v.string(),
    currency: v.optional(v.string()),
    currencySymbol: v.optional(v.string()),
    currencyPosition: v.optional(v.string()),
    locale: v.optional(v.string()),
    description: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactAddress: v.optional(v.string()),
    contactCity: v.optional(v.string()),
    contactCountry: v.optional(v.string()),
    storeCategory: v.optional(v.string()),
    confirmationFeePerDelivered: v.optional(v.number()),
    freeShippingThreshold: v.optional(v.number()),
    defaultShippingFee: v.optional(v.number()),
    taxRate: v.optional(v.number()),
    taxIncluded: v.optional(v.boolean()),
    minimumOrderAmount: v.optional(v.number()),
    logoUrl: v.optional(v.string()),
    faviconUrl: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
    withDefaults: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (me.role !== "SUPER_ADMIN") {
      throw new Error("Only SUPER_ADMIN can create tenants");
    }

    const slug = args.slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    if (!slug) throw new Error("Invalid slug");

    const existing = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existing) throw new Error("Slug already exists");

    const currency = args.currency ?? "MAD";
    const currencySymbol =
      args.currencySymbol ??
      (currency === "MAD"
        ? "DH"
        : currency === "XOF"
          ? "CFA"
          : currency === "EUR"
            ? "€"
            : currency === "USD"
              ? "$"
              : currency);

    const tenantId = await ctx.db.insert("tenants", {
      slug,
      name: args.name.trim(),
      currency,
      currencySymbol,
      currencyPosition: args.currencyPosition ?? "after",
      locale: args.locale ?? "fr",
      description: args.description,
      contactEmail: args.contactEmail,
      contactPhone: args.contactPhone,
      contactAddress: args.contactAddress,
      contactCity: args.contactCity,
      contactCountry: args.contactCountry ?? "MA",
      storeCategory: args.storeCategory,
      confirmationFeePerDelivered: args.confirmationFeePerDelivered ?? 0,
      freeShippingThreshold: args.freeShippingThreshold,
      defaultShippingFee: args.defaultShippingFee ?? 0,
      taxRate: args.taxRate ?? 0,
      taxIncluded: args.taxIncluded ?? true,
      minimumOrderAmount: args.minimumOrderAmount ?? 0,
      logoUrl: args.logoUrl,
      faviconUrl: args.faviconUrl,
      isActive: args.isActive ?? true,
      paymentMethods: { cod: true },
    });

    if (args.withDefaults !== false) {
      const warehouseId = await ctx.db.insert("warehouses", {
        tenantId,
        name: "Main warehouse",
        country: args.contactCountry ?? "MA",
        city: args.contactCity ?? "Casablanca",
        address: args.contactAddress,
        isActive: true,
      });

      await ctx.db.insert("productCategories", {
        tenantId,
        name: "General",
        slug: "general",
        position: 0,
      });

      await ctx.db.insert("products", {
        tenantId,
        title: "Sample product",
        slug: "sample-product",
        description: "Replace this with your first real product.",
        priceInt: 9900,
        stockQty: 50,
        locationStock: [{ warehouseId, quantity: 50 }],
        status: "ACTIVE",
      });
    }

    return { id: tenantId, slug };
  },
});

/** Create store right after signup (authenticated, no role yet). */
export const onboardFromSignup = mutation({
  args: {
    storeName: v.string(),
    storeSlug: v.string(),
    country: v.string(),
    currency: v.string(),
    storeCategory: v.string(),
    confirmationFeePerDelivered: v.optional(v.number()),
    defaultShippingFee: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Unauthorized");
    if (user.tenantId) {
      return { id: user.tenantId, alreadyOnboarded: true };
    }

    const slug = args.storeSlug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    if (!slug) throw new Error("Invalid store slug");
    if (!args.storeName.trim()) throw new Error("Store name is required");

    const existing = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (existing) throw new Error("This store slug is already taken");

    const currency = args.currency || "MAD";
    const currencySymbol =
      currency === "MAD"
        ? "DH"
        : currency === "XOF"
          ? "CFA"
          : currency === "EUR"
            ? "€"
            : currency === "USD"
              ? "$"
              : currency;

    const confirmationFee = Math.max(
      0,
      Math.round((args.confirmationFeePerDelivered ?? 0) * 100),
    );
    const shippingFee = Math.max(
      0,
      Math.round((args.defaultShippingFee ?? 0) * 100),
    );

    const tenantId = await ctx.db.insert("tenants", {
      slug,
      name: args.storeName.trim(),
      currency,
      currencySymbol,
      currencyPosition: "after",
      locale: "fr",
      contactCountry: args.country || "MA",
      storeCategory: args.storeCategory || "other",
      confirmationFeePerDelivered: confirmationFee,
      defaultShippingFee: shippingFee,
      taxRate: 0,
      taxIncluded: true,
      minimumOrderAmount: 0,
      isActive: true,
      paymentMethods: { cod: true },
      contactEmail: user.email,
    });

    const warehouseId = await ctx.db.insert("warehouses", {
      tenantId,
      name: "Main warehouse",
      country: args.country || "MA",
      city: "Main city",
      isActive: true,
    });

    await ctx.db.insert("productCategories", {
      tenantId,
      name: "General",
      slug: "general",
      position: 0,
    });

    await ctx.db.insert("products", {
      tenantId,
      title: "Sample product",
      slug: "sample-product",
      description: "Replace with your first product.",
      priceInt: 9900,
      stockQty: 50,
      locationStock: [{ warehouseId, quantity: 50 }],
      status: "ACTIVE",
    });

    const hasSuperAdmin = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "SUPER_ADMIN"))
      .first();

    await ctx.db.patch(user._id, {
      role: hasSuperAdmin ? "BRAND_ADMIN" : "SUPER_ADMIN",
      tenantId,
      firstName: user.firstName ?? user.name?.split(" ")[0],
    });

    return { id: tenantId, slug, storeUrl: `/s/${slug}` };
  },
});

export const update = mutation({
  args: {
    tenantId: v.id("tenants"),
    slug: v.optional(v.string()),
    name: v.optional(v.string()),
    currency: v.optional(v.string()),
    currencySymbol: v.optional(v.string()),
    currencyPosition: v.optional(v.string()),
    locale: v.optional(v.string()),
    description: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactAddress: v.optional(v.string()),
    contactCity: v.optional(v.string()),
    contactCountry: v.optional(v.string()),
    storeCategory: v.optional(v.string()),
    confirmationFeePerDelivered: v.optional(v.number()),
    freeShippingThreshold: v.optional(v.number()),
    defaultShippingFee: v.optional(v.number()),
    taxRate: v.optional(v.number()),
    taxIncluded: v.optional(v.boolean()),
    minimumOrderAmount: v.optional(v.number()),
    logoUrl: v.optional(v.string()),
    faviconUrl: v.optional(v.string()),
    brandColors: v.optional(v.any()),
    socialMedia: v.optional(v.any()),
    emailNotifications: v.optional(v.any()),
    pixels: v.optional(v.any()),
    paymentMethods: v.optional(v.any()),
    storeHours: v.optional(v.any()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (me.role !== "SUPER_ADMIN" && me.role !== "BRAND_ADMIN") {
      throw new Error("Forbidden");
    }
    if (me.role === "BRAND_ADMIN" && me.tenantId !== args.tenantId) {
      throw new Error("Forbidden");
    }

    const tenant = await ctx.db.get(args.tenantId);
    if (!tenant) throw new Error("Tenant not found");

    if (args.slug && args.slug !== tenant.slug) {
      const existing = await ctx.db
        .query("tenants")
        .withIndex("by_slug", (q) => q.eq("slug", args.slug!))
        .unique();
      if (existing) throw new Error("Slug already exists");
    }

    const { tenantId, ...patch } = args;
    await ctx.db.patch(tenantId, patch);
    return { ok: true };
  },
});

export const seedDemo = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireAdmin(ctx);
    if (me.role !== "SUPER_ADMIN") {
      throw new Error("Only SUPER_ADMIN can seed");
    }

    let tenantId;
    const existing = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", "demo"))
      .unique();

    if (existing) {
      tenantId = existing._id;
    } else {
      tenantId = await ctx.db.insert("tenants", {
        slug: "demo",
        name: "Demo Brand",
        currency: "MAD",
        currencySymbol: "DH",
        currencyPosition: "after",
        locale: "fr",
        description: "Demo tenant for COD CRM — Morocco",
        contactEmail: "contact@demo.ma",
        contactPhone: "+212600000000",
        contactAddress: "123 Boulevard Mohammed V",
        contactCity: "Casablanca",
        contactCountry: "MA",
        freeShippingThreshold: 50000,
        defaultShippingFee: 0,
        confirmationFeePerDelivered: 1000,
        storeCategory: "other",
        taxRate: 0,
        taxIncluded: true,
        minimumOrderAmount: 0,
        isActive: true,
      });
    }

    const warehouseExisting = await ctx.db
      .query("warehouses")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .first();

    let warehouseId = warehouseExisting?._id;
    if (!warehouseId) {
      warehouseId = await ctx.db.insert("warehouses", {
        tenantId,
        name: "Entrepôt Casablanca",
        country: "MA",
        city: "Casablanca",
        address: "Zone industrielle",
        isActive: true,
      });
    }

    const categoryExisting = await ctx.db
      .query("productCategories")
      .withIndex("by_tenant_slug", (q) =>
        q.eq("tenantId", tenantId).eq("slug", "general"),
      )
      .unique();

    let categoryId = categoryExisting?._id;
    if (!categoryId) {
      categoryId = await ctx.db.insert("productCategories", {
        tenantId,
        name: "Général",
        slug: "general",
        position: 0,
      });
    }

    const productExisting = await ctx.db
      .query("products")
      .withIndex("by_tenant_slug", (q) =>
        q.eq("tenantId", tenantId).eq("slug", "produit-demo"),
      )
      .unique();

    if (!productExisting) {
      await ctx.db.insert("products", {
        tenantId,
        categoryId,
        title: "Produit Démo",
        slug: "produit-demo",
        description: "Produit de démonstration COD CRM",
        priceInt: 19900,
        minPriceInt: 15000,
        stockQty: 100,
        locationStock: [{ warehouseId: warehouseId as string, quantity: 100 }],
        status: "ACTIVE",
        imageUrl: undefined,
      });
    }

    return { tenantId, id: tenantId };
  },
});
