import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { productStatuses } from "./schema";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
  resolveTenantFilter,
} from "./lib/permissions";
import {
  adjustLocationStock,
  docWithMeta,
  parseLocationStock,
  sumLocationStock,
  withId,
} from "./lib/serialize";

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    search: v.optional(v.string()),
    status: v.optional(productStatuses),
    stockStatus: v.optional(
      v.union(
        v.literal("in_stock"),
        v.literal("out_of_stock"),
        v.literal("low_stock"),
      ),
    ),
    warehouseId: v.optional(v.id("warehouses")),
    hasVariants: v.optional(v.boolean()),
    limit: v.optional(v.number()),
    page: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return { items: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } };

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

    if (args.stockStatus === "in_stock") {
      products = products.filter((p) => p.stockQty > 0);
    } else if (args.stockStatus === "out_of_stock") {
      products = products.filter((p) => p.stockQty <= 0);
    } else if (args.stockStatus === "low_stock") {
      products = products.filter((p) => p.stockQty > 0 && p.stockQty <= 10);
    }

    if (args.warehouseId) {
      const whId = args.warehouseId;
      products = products.filter((p) => {
        const loc = parseLocationStock(p.locationStock);
        return loc.some((l) => l.warehouseId === whId && l.quantity > 0);
      });
    }

    const rows = await Promise.all(
      products.map(async (product) => {
        const variants = await ctx.db
          .query("productVariants")
          .withIndex("by_product", (q) => q.eq("productId", product._id))
          .collect();

        if (args.hasVariants === true && variants.length === 0) return null;
        if (args.hasVariants === false && variants.length > 0) return null;

        return {
          ...docWithMeta(product),
          locationStock: parseLocationStock(product.locationStock),
          variants: variants.map((variant) => ({
            ...withId(variant),
            locationStock: parseLocationStock(variant.locationStock),
          })),
        };
      }),
    );

    const items = rows.filter(Boolean) as NonNullable<(typeof rows)[number]>[];
    items.sort((a, b) => b._creationTime - a._creationTime);

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paged = items.slice((page - 1) * limit, page * limit);

    return {
      items: paged,
      pagination: { page, limit, total, totalPages },
    };
  },
});

export const adjustProduct = mutation({
  args: {
    productId: v.id("products"),
    quantity: v.number(),
    warehouseId: v.optional(v.id("warehouses")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const previousQty = product.stockQty;
    let newQty: number;
    let locationStock = parseLocationStock(product.locationStock);

    if (args.warehouseId) {
      const warehouse = await ctx.db.get(args.warehouseId);
      if (!warehouse || warehouse.tenantId !== product.tenantId) {
        throw new Error("Invalid warehouse");
      }
      locationStock = adjustLocationStock(
        locationStock,
        args.warehouseId,
        args.quantity,
      );
      newQty = sumLocationStock(locationStock);
    } else {
      newQty = previousQty + args.quantity;
    }

    await ctx.db.patch(args.productId, {
      stockQty: newQty,
      locationStock,
    });

    await ctx.db.insert("inventoryHistory", {
      tenantId: product.tenantId,
      productId: product._id,
      warehouseId: args.warehouseId,
      action: args.quantity >= 0 ? "ADD" : "REMOVE",
      quantity: Math.abs(args.quantity),
      previousQty,
      newQty,
      notes: args.notes,
      userId: me._id,
    });

    return { ok: true, stockQty: newQty, locationStock };
  },
});

export const adjustVariant = mutation({
  args: {
    variantId: v.id("productVariants"),
    quantity: v.number(),
    warehouseId: v.optional(v.id("warehouses")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const variant = await ctx.db.get(args.variantId);
    if (!variant) throw new Error("Variant not found");

    const product = await ctx.db.get(variant.productId);
    if (!product || !canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const previousQty = variant.stockQty;
    let newQty: number;
    let locationStock = parseLocationStock(variant.locationStock);

    if (args.warehouseId) {
      const warehouse = await ctx.db.get(args.warehouseId);
      if (!warehouse || warehouse.tenantId !== product.tenantId) {
        throw new Error("Invalid warehouse");
      }
      locationStock = adjustLocationStock(
        locationStock,
        args.warehouseId,
        args.quantity,
      );
      newQty = sumLocationStock(locationStock);
    } else {
      newQty = previousQty + args.quantity;
    }

    await ctx.db.patch(args.variantId, {
      stockQty: newQty,
      locationStock,
    });

    const variants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", variant.productId))
      .collect();
    const productStock = variants.reduce((sum, v) => sum + v.stockQty, 0);
    await ctx.db.patch(variant.productId, { stockQty: productStock });

    await ctx.db.insert("inventoryHistory", {
      tenantId: product.tenantId,
      productId: product._id,
      variantId: variant._id,
      warehouseId: args.warehouseId,
      action: args.quantity >= 0 ? "ADD" : "REMOVE",
      quantity: Math.abs(args.quantity),
      previousQty,
      newQty,
      notes: args.notes,
      userId: me._id,
    });

    return { ok: true, stockQty: newQty, locationStock, productStockQty: productStock };
  },
});

export const history = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    productId: v.optional(v.id("products")),
    variantId: v.optional(v.id("productVariants")),
    warehouseId: v.optional(v.id("warehouses")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const limit = args.limit ?? 100;

    let records;
    if (args.productId) {
      records = await ctx.db
        .query("inventoryHistory")
        .withIndex("by_product", (q) => q.eq("productId", args.productId!))
        .order("desc")
        .take(limit);
    } else if (args.variantId) {
      records = await ctx.db
        .query("inventoryHistory")
        .withIndex("by_variant", (q) => q.eq("variantId", args.variantId!))
        .order("desc")
        .take(limit);
    } else if (args.warehouseId) {
      records = await ctx.db
        .query("inventoryHistory")
        .withIndex("by_warehouse", (q) => q.eq("warehouseId", args.warehouseId!))
        .order("desc")
        .take(limit);
    } else if (tenants !== "all") {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("inventoryHistory")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .order("desc")
            .take(limit),
        ),
      );
      records = batches
        .flat()
        .sort((a, b) => b._creationTime - a._creationTime)
        .slice(0, limit);
    } else {
      records = await ctx.db
        .query("inventoryHistory")
        .order("desc")
        .take(limit);
    }

    return records.map((r) => docWithMeta(r));
  },
});
