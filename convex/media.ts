import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { mediaTypes } from "./schema";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
} from "./lib/permissions";
import { withId } from "./lib/serialize";
import type { Id } from "./_generated/dataModel";

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    productId: v.optional(v.id("products")),
    variantId: v.optional(v.id("productVariants")),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    if (args.variantId) {
      const variant = await ctx.db.get(args.variantId);
      if (!variant) return [];
      const product = await ctx.db.get(variant.productId);
      if (!product || !canAccessTenant(me, product.tenantId)) {
        throw new Error("Forbidden");
      }
      const rows = await ctx.db
        .query("media")
        .withIndex("by_variant", (q) => q.eq("variantId", args.variantId!))
        .collect();
      return rows.map(withId).sort((a, b) => a.position - b.position);
    }

    if (args.productId) {
      const product = await ctx.db.get(args.productId);
      if (!product || !canAccessTenant(me, product.tenantId)) {
        throw new Error("Forbidden");
      }
      const rows = await ctx.db
        .query("media")
        .withIndex("by_product", (q) => q.eq("productId", args.productId!))
        .collect();
      return rows.map(withId).sort((a, b) => a.position - b.position);
    }

    const tenantId = args.tenantId ?? me.tenantId;
    if (!tenantId) return [];
    if (!canAccessTenant(me, tenantId as Id<"tenants">)) {
      throw new Error("Forbidden");
    }

    const rows = await ctx.db
      .query("media")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId as Id<"tenants">))
      .collect();
    return rows.map(withId).sort((a, b) => a.position - b.position);
  },
});

export const get = query({
  args: { mediaId: v.id("media") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const media = await ctx.db.get(args.mediaId);
    if (!media) return null;
    if (!canAccessTenant(me, media.tenantId)) {
      throw new Error("Forbidden");
    }
    return withId(media);
  },
});

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    url: v.string(),
    filename: v.optional(v.string()),
    mimeType: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    alt: v.optional(v.string()),
    type: v.optional(mediaTypes),
    position: v.optional(v.number()),
    productId: v.optional(v.id("products")),
    variantId: v.optional(v.id("productVariants")),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }

    if (args.productId) {
      const product = await ctx.db.get(args.productId);
      if (!product || product.tenantId !== args.tenantId) {
        throw new Error("Product not found");
      }
    }

    if (args.variantId) {
      const variant = await ctx.db.get(args.variantId);
      if (!variant) throw new Error("Variant not found");
      const product = await ctx.db.get(variant.productId);
      if (!product || product.tenantId !== args.tenantId) {
        throw new Error("Variant not found");
      }
    }

    const id = await ctx.db.insert("media", {
      tenantId: args.tenantId,
      url: args.url,
      filename: args.filename,
      mimeType: args.mimeType,
      fileSize: args.fileSize,
      width: args.width,
      height: args.height,
      alt: args.alt,
      type: args.type ?? "IMAGE",
      position: args.position ?? 0,
      productId: args.productId,
      variantId: args.variantId,
    });

    return { id };
  },
});

export const update = mutation({
  args: {
    mediaId: v.id("media"),
    url: v.optional(v.string()),
    filename: v.optional(v.string()),
    mimeType: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    alt: v.optional(v.string()),
    type: v.optional(mediaTypes),
    position: v.optional(v.number()),
    productId: v.optional(v.id("products")),
    variantId: v.optional(v.union(v.id("productVariants"), v.null())),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const media = await ctx.db.get(args.mediaId);
    if (!media) throw new Error("Media not found");
    if (!canAccessTenant(me, media.tenantId)) {
      throw new Error("Forbidden");
    }

    const { mediaId, variantId, ...rest } = args;
    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined) patch[key] = value;
    }

    if (variantId === null) {
      const { _id, _creationTime, variantId: _drop, ...keep } = {
        ...media,
        ...patch,
      } as typeof media & Record<string, unknown>;
      void _id;
      void _creationTime;
      void _drop;
      await ctx.db.replace(mediaId, keep as typeof media);
    } else {
      if (variantId !== undefined) patch.variantId = variantId;
      await ctx.db.patch(mediaId, patch);
    }
    return { ok: true };
  },
});
export const remove = mutation({
  args: { mediaId: v.id("media") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const media = await ctx.db.get(args.mediaId);
    if (!media) throw new Error("Media not found");
    if (!canAccessTenant(me, media.tenantId)) {
      throw new Error("Forbidden");
    }
    await ctx.db.delete(args.mediaId);
    return { ok: true };
  },
});
