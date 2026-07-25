import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
} from "./lib/permissions";
import {
  parseLocationStock,
  withId,
} from "./lib/serialize";

function cartesian<T>(arrays: T[][]): T[][] {
  if (arrays.length === 0) return [[]];
  return arrays.reduce<T[][]>(
    (acc, curr) => acc.flatMap((a) => curr.map((c) => [...a, c])),
    [[]],
  );
}

/** Normalize option values (string | { name } | color label) to display strings. */
function normalizeOptionValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") {
    const colorMatch = value.match(/^(.+?)\s*\(#[\da-fA-F]{6}\)$/);
    if (colorMatch) return colorMatch[1].trim();
    return value.trim();
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.name === "string") return obj.name.trim();
    if (typeof obj.label === "string") return obj.label.trim();
    if (typeof obj.value === "string") return obj.value.trim();
  }
  return String(value).trim();
}

function optionValueList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeOptionValue)
    .filter((s) => s.length > 0);
}

export const listOptions = query({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    const product = await ctx.db.get(args.productId);
    if (!product) return [];
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const options = await ctx.db
      .query("productOptions")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .collect();

    return options.map(withId).sort((a, b) => a.position - b.position);
  },
});

export const listVariants = query({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    const product = await ctx.db.get(args.productId);
    if (!product) return [];
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const variants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .collect();

    const withMedia = await Promise.all(
      variants.map(async (variant) => {
        const media = await ctx.db
          .query("media")
          .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
          .collect();
        return {
          ...withId(variant),
          locationStock: parseLocationStock(variant.locationStock),
          media: media
            .map(withId)
            .sort((a, b) => a.position - b.position),
        };
      }),
    );

    return withMedia.sort((a, b) => a.position - b.position);
  },
});

export const createOption = mutation({
  args: {
    productId: v.id("products"),
    name: v.string(),
    type: v.optional(v.string()),
    values: v.any(),
    position: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const existing = await ctx.db
      .query("productOptions")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .collect();

    const id = await ctx.db.insert("productOptions", {
      productId: args.productId,
      name: args.name,
      type: args.type,
      values: args.values,
      position: args.position ?? existing.length,
    });

    return { id };
  },
});

export const updateOption = mutation({
  args: {
    optionId: v.id("productOptions"),
    name: v.optional(v.string()),
    type: v.optional(v.string()),
    values: v.optional(v.any()),
    position: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const option = await ctx.db.get(args.optionId);
    if (!option) throw new Error("Option not found");

    const product = await ctx.db.get(option.productId);
    if (!product || !canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const { optionId, ...patch } = args;
    await ctx.db.patch(optionId, patch);
    return { ok: true };
  },
});

export const deleteOption = mutation({
  args: { optionId: v.id("productOptions") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const option = await ctx.db.get(args.optionId);
    if (!option) throw new Error("Option not found");

    const product = await ctx.db.get(option.productId);
    if (!product || !canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    await ctx.db.delete(args.optionId);
    return { ok: true };
  },
});

export const createVariant = mutation({
  args: {
    productId: v.id("products"),
    name: v.string(),
    sku: v.optional(v.string()),
    priceInt: v.number(),
    stockQty: v.optional(v.number()),
    optionValues: v.optional(v.any()),
    position: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const existing = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .collect();

    const id = await ctx.db.insert("productVariants", {
      productId: args.productId,
      name: args.name,
      sku: args.sku,
      priceInt: args.priceInt,
      stockQty: args.stockQty ?? 0,
      locationStock: [],
      optionValues: args.optionValues,
      position: args.position ?? existing.length,
    });

    const variants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .collect();
    const totalStock = variants.reduce((sum, v) => sum + v.stockQty, 0);
    await ctx.db.patch(args.productId, { stockQty: totalStock });

    return { id };
  },
});

export const updateVariant = mutation({
  args: {
    variantId: v.id("productVariants"),
    name: v.optional(v.string()),
    sku: v.optional(v.string()),
    priceInt: v.optional(v.number()),
    stockQty: v.optional(v.number()),
    optionValues: v.optional(v.any()),
    position: v.optional(v.number()),
    mediaIds: v.optional(v.array(v.id("media"))),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const variant = await ctx.db.get(args.variantId);
    if (!variant) throw new Error("Variant not found");

    const product = await ctx.db.get(variant.productId);
    if (!product || !canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const { variantId, mediaIds, ...patch } = args;
    const cleanPatch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) cleanPatch[key] = value;
    }
    if (Object.keys(cleanPatch).length > 0) {
      await ctx.db.patch(variantId, cleanPatch);
    }

    if (mediaIds !== undefined) {
      const linked = await ctx.db
        .query("media")
        .withIndex("by_variant", (q) => q.eq("variantId", variantId))
        .collect();

      for (const row of linked) {
        if (!mediaIds.includes(row._id)) {
          const { _id, _creationTime, variantId: _drop, ...keep } = row;
          void _id;
          void _creationTime;
          void _drop;
          await ctx.db.replace(row._id, keep);
        }
      }

      const wanted = new Set(mediaIds);
      for (const mediaId of wanted) {
        const row = await ctx.db.get(mediaId);
        if (!row || row.productId !== variant.productId) continue;
        if (row.variantId !== variantId) {
          await ctx.db.patch(mediaId, { variantId });
        }
      }
    }

    const variants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", variant.productId))
      .collect();
    const totalStock = variants.reduce((sum, v) => sum + v.stockQty, 0);
    await ctx.db.patch(variant.productId, { stockQty: totalStock });

    return { ok: true };
  },
});

export const deleteVariant = mutation({
  args: { variantId: v.id("productVariants") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const variant = await ctx.db.get(args.variantId);
    if (!variant) throw new Error("Variant not found");

    const product = await ctx.db.get(variant.productId);
    if (!product || !canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    await ctx.db.delete(args.variantId);

    const variants = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", variant.productId))
      .collect();
    const totalStock = variants.reduce((sum, v) => sum + v.stockQty, 0);
    await ctx.db.patch(variant.productId, { stockQty: totalStock });

    return { ok: true };
  },
});

export const generateVariants = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    if (!canAccessTenant(me, product.tenantId)) {
      throw new Error("Forbidden");
    }

    const options = await ctx.db
      .query("productOptions")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .collect();

    if (options.length === 0) {
      throw new Error("No options defined. Add options first.");
    }

    const valueSets = options.map((opt) => {
      const values = optionValueList(opt.values);
      return values.map((val) => ({ option: opt.name, value: val }));
    });

    if (valueSets.some((set) => set.length === 0)) {
      throw new Error("Each option needs at least one value before generating variants");
    }

    const combos = cartesian(valueSets);
    const existing = await ctx.db
      .query("productVariants")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .collect();

    let position = existing.length;
    const created: string[] = [];

    for (const combo of combos) {
      const optionValues: Record<string, string> = {};
      const nameParts: string[] = [];
      for (const part of combo) {
        optionValues[part.option] = part.value;
        nameParts.push(part.value);
      }
      const name = nameParts.join(" / ");

      const duplicate = existing.some((v) => {
        const ov = (v.optionValues ?? {}) as Record<string, string>;
        return Object.entries(optionValues).every(([k, val]) => ov[k] === val);
      });
      if (duplicate) continue;

      const id = await ctx.db.insert("productVariants", {
        productId: args.productId,
        name,
        priceInt: product.priceInt,
        stockQty: 0,
        locationStock: [],
        optionValues,
        position: position++,
      });
      created.push(id);
    }

    return { created, count: created.length };
  },
});

// Aliases for module API consistency
export const list = listVariants;
export const create = createVariant;
export const update = updateVariant;
export const remove = deleteVariant;
export const generate = generateVariants;
