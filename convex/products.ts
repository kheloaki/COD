import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { productStatuses } from "./schema";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
  resolveTenantFilter,
} from "./lib/permissions";
import { docWithMeta, parseLocationStock, withId } from "./lib/serialize";

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    status: v.optional(productStatuses),
    search: v.optional(v.string()),
    limit: v.optional(v.number()),
    page: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return { products: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } };

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const limit = args.limit ?? 50;
    const page = args.page ?? 1;

    let products;
    if (tenants === "all") {
      products = await ctx.db.query("products").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("products")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .collect(),
        ),
      );
      products = batches.flat();
    }

    if (args.status) {
      products = products.filter((p) => p.status === args.status);
    }

    if (args.search) {
      const q = args.search.toLowerCase();
      products = products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q),
      );
    }

    products.sort((a, b) => b._creationTime - a._creationTime);

    const total = products.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paged = products.slice((page - 1) * limit, page * limit);

    const rows = await Promise.all(
      paged.map(async (product) => {
        const [variants, media, category] = await Promise.all([
          ctx.db
            .query("productVariants")
            .withIndex("by_product", (q) => q.eq("productId", product._id))
            .collect(),
          ctx.db
            .query("media")
            .withIndex("by_product", (q) => q.eq("productId", product._id))
            .collect(),
          product.categoryId ? ctx.db.get(product.categoryId) : null,
        ]);
        const variantsWithMedia = await Promise.all(
          variants.map(async (variant) => {
            const variantMedia = await ctx.db
              .query("media")
              .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
              .collect();
            return {
              ...withId(variant),
              media: variantMedia
                .map(withId)
                .sort((a, b) => a.position - b.position),
            };
          }),
        );
        const productGallery = media
          .filter((m) => !m.variantId)
          .sort((a, b) => a.position - b.position);
        return {
          ...docWithMeta(product),
          locationStock: parseLocationStock(product.locationStock),
          variants: variantsWithMedia,
          media: productGallery.map(withId),
          category: category ? withId(category) : null,
        };
      }),
    );

    return {
      products: rows,
      pagination: { page, limit, total, totalPages },
    };
  },
});

export const get = query({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const product = await ctx.db.get(args.productId);
    if (!product) return null;
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const [options, variants, media, category] = await Promise.all([
      ctx.db
        .query("productOptions")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
      ctx.db
        .query("productVariants")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
      ctx.db
        .query("media")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
      product.categoryId ? ctx.db.get(product.categoryId) : null,
    ]);

    const variantsWithMedia = await Promise.all(
      variants.map(async (variant) => {
        const variantMedia = await ctx.db
          .query("media")
          .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
          .collect();
        return {
          ...withId(variant),
          locationStock: parseLocationStock(variant.locationStock),
          media: variantMedia.map(withId),
        };
      }),
    );

    return {
      ...docWithMeta(product),
      locationStock: parseLocationStock(product.locationStock),
      options: options.map(withId),
      variants: variantsWithMedia,
      media: media
        .filter((m) => !m.variantId)
        .map(withId)
        .sort((a, b) => a.position - b.position),
      category: category ? withId(category) : null,
    };
  },
});

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    title: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    priceInt: v.number(),
    minPriceInt: v.optional(v.number()),
    compareAtPrice: v.optional(v.number()),
    stockQty: v.optional(v.number()),
    status: v.optional(productStatuses),
    imageUrl: v.optional(v.string()),
    categoryId: v.optional(v.id("productCategories")),
    material: v.optional(v.string()),
    origin: v.optional(v.string()),
    subtitle: v.optional(v.string()),
    productKind: v.optional(v.string()),
    specs: v.optional(v.any()),
    details: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }

    const existing = await ctx.db
      .query("products")
      .withIndex("by_tenant_slug", (q) =>
        q.eq("tenantId", args.tenantId).eq("slug", args.slug),
      )
      .unique();
    if (existing) throw new Error("Slug already exists for this tenant");

    const id = await ctx.db.insert("products", {
      tenantId: args.tenantId,
      title: args.title,
      slug: args.slug,
      description: args.description,
      priceInt: args.priceInt,
      minPriceInt: args.minPriceInt,
      compareAtPrice: args.compareAtPrice,
      stockQty: args.stockQty ?? 0,
      locationStock: [],
      status: args.status ?? "DRAFT",
      imageUrl: args.imageUrl,
      categoryId: args.categoryId,
      material: args.material,
      origin: args.origin,
      subtitle: args.subtitle,
      productKind: args.productKind,
      specs: args.specs,
      details: args.details,
    });

    return { id };
  },
});

export const update = mutation({
  args: {
    productId: v.id("products"),
    title: v.optional(v.string()),
    slug: v.optional(v.string()),
    description: v.optional(v.string()),
    priceInt: v.optional(v.number()),
    minPriceInt: v.optional(v.number()),
    compareAtPrice: v.optional(v.number()),
    stockQty: v.optional(v.number()),
    status: v.optional(productStatuses),
    imageUrl: v.optional(v.string()),
    categoryId: v.optional(v.id("productCategories")),
    material: v.optional(v.string()),
    origin: v.optional(v.string()),
    subtitle: v.optional(v.string()),
    productKind: v.optional(v.string()),
    specs: v.optional(v.any()),
    details: v.optional(v.any()),
    saleLabel: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    if (args.slug && args.slug !== product.slug) {
      const existing = await ctx.db
        .query("products")
        .withIndex("by_tenant_slug", (q) =>
          q.eq("tenantId", product.tenantId).eq("slug", args.slug!),
        )
        .unique();
      if (existing) throw new Error("Slug already exists for this tenant");
    }

    const { productId, ...patch } = args;
    await ctx.db.patch(productId, patch);
    return { ok: true };
  },
});

export const remove = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const orderItems = await ctx.db
      .query("orderItems")
      .withIndex("by_product", (q) => q.eq("productId", product._id))
      .take(1);
    if (orderItems.length > 0) {
      throw new Error(
        "Cannot delete a product that appears on orders. Archive it instead.",
      );
    }

    const [variants, options, media, history] = await Promise.all([
      ctx.db
        .query("productVariants")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
      ctx.db
        .query("productOptions")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
      ctx.db
        .query("media")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
      ctx.db
        .query("inventoryHistory")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
    ]);

    for (const variant of variants) {
      const variantHistory = await ctx.db
        .query("inventoryHistory")
        .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
        .collect();
      for (const row of variantHistory) {
        await ctx.db.delete(row._id);
      }
      await ctx.db.delete(variant._id);
    }

    for (const option of options) {
      await ctx.db.delete(option._id);
    }
    for (const item of media) {
      await ctx.db.delete(item._id);
    }
    for (const row of history) {
      await ctx.db.delete(row._id);
    }

    await ctx.db.delete(product._id);
    return { ok: true };
  },
});
