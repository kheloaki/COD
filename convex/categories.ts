import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  canAccessTenant,
  getAdminUser,
  requireAdmin,
  resolveTenantFilter,
} from "./lib/permissions";
import { docWithMeta, withId } from "./lib/serialize";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);

    let categories;
    if (tenants === "all") {
      categories = await ctx.db.query("productCategories").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("productCategories")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .collect(),
        ),
      );
      categories = batches.flat();
    }

    return categories
      .map((c) => docWithMeta(c))
      .sort((a, b) => a.position - b.position);
  },
});

export const get = query({
  args: { categoryId: v.id("productCategories") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const category = await ctx.db.get(args.categoryId);
    if (!category) return null;
    if (!canAccessTenant(me, category.tenantId)) {
      throw new Error("Forbidden");
    }

    const products = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", category._id))
      .collect();

    return {
      ...docWithMeta(category),
      products: products.map((p) => withId(p)),
    };
  },
});

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    name: v.string(),
    slug: v.optional(v.string()),
    description: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    position: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }

    const slug = args.slug ?? slugify(args.name);
    const existing = await ctx.db
      .query("productCategories")
      .withIndex("by_tenant_slug", (q) =>
        q.eq("tenantId", args.tenantId).eq("slug", slug),
      )
      .unique();
    if (existing) throw new Error("Category slug already exists");

    const siblings = await ctx.db
      .query("productCategories")
      .withIndex("by_tenant", (q) => q.eq("tenantId", args.tenantId))
      .collect();

    const id = await ctx.db.insert("productCategories", {
      tenantId: args.tenantId,
      name: args.name,
      slug,
      description: args.description,
      imageUrl: args.imageUrl,
      position: args.position ?? siblings.length,
    });

    return { id };
  },
});

export const update = mutation({
  args: {
    categoryId: v.id("productCategories"),
    name: v.optional(v.string()),
    slug: v.optional(v.string()),
    description: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    position: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const category = await ctx.db.get(args.categoryId);
    if (!category) throw new Error("Category not found");
    if (!canAccessTenant(me, category.tenantId)) {
      throw new Error("Forbidden");
    }

    if (args.slug && args.slug !== category.slug) {
      const existing = await ctx.db
        .query("productCategories")
        .withIndex("by_tenant_slug", (q) =>
          q.eq("tenantId", category.tenantId).eq("slug", args.slug!),
        )
        .unique();
      if (existing) throw new Error("Category slug already exists");
    }

    const { categoryId, ...patch } = args;
    await ctx.db.patch(categoryId, patch);
    return { ok: true };
  },
});

export const remove = mutation({
  args: { categoryId: v.id("productCategories") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const category = await ctx.db.get(args.categoryId);
    if (!category) throw new Error("Category not found");
    if (!canAccessTenant(me, category.tenantId)) {
      throw new Error("Forbidden");
    }

    const products = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", category._id))
      .collect();

    for (const product of products) {
      await ctx.db.patch(product._id, { categoryId: undefined });
    }

    await ctx.db.delete(args.categoryId);
    return { ok: true };
  },
});
