import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { nextOrderNumber, recalcOrderTotals } from "./lib/orderHelpers";
import { docWithMeta, withId } from "./lib/serialize";
import { Id } from "./_generated/dataModel";

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const tenant = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!tenant || !tenant.isActive) return null;
    return docWithMeta(tenant);
  },
});

export const listProducts = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const tenant = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!tenant || !tenant.isActive) return [];

    const products = await ctx.db
      .query("products")
      .withIndex("by_tenant_status", (q) =>
        q.eq("tenantId", tenant._id).eq("status", "ACTIVE"),
      )
      .collect();

    return products
      .sort((a, b) => b._creationTime - a._creationTime)
      .map((p) => docWithMeta(p));
  },
});

export const getProduct = query({
  args: { slug: v.string(), productSlug: v.string() },
  handler: async (ctx, args) => {
    const tenant = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!tenant || !tenant.isActive) return null;

    const product = await ctx.db
      .query("products")
      .withIndex("by_tenant_slug", (q) =>
        q.eq("tenantId", tenant._id).eq("slug", args.productSlug),
      )
      .unique();
    if (!product || product.status !== "ACTIVE") return null;

    const [variants, media] = await Promise.all([
      ctx.db
        .query("productVariants")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
      ctx.db
        .query("media")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect(),
    ]);

    return {
      ...docWithMeta(product),
      tenant: docWithMeta(tenant),
      variants: variants.map(withId),
      media: media.map(withId),
    };
  },
});

export const placeOrder = mutation({
  args: {
    slug: v.string(),
    customer: v.object({
      fullName: v.string(),
      phone: v.string(),
      city: v.optional(v.string()),
      address1: v.string(),
      address2: v.optional(v.string()),
      notes: v.optional(v.string()),
    }),
    items: v.array(
      v.object({
        productId: v.id("products"),
        variantId: v.optional(v.id("productVariants")),
        quantity: v.number(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const tenant = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!tenant || !tenant.isActive) {
      throw new Error("Store not found");
    }
    if (args.items.length === 0) {
      throw new Error("Cart is empty");
    }

    const fullName = args.customer.fullName.trim();
    const phone = args.customer.phone.trim();
    const address1 = args.customer.address1.trim();
    if (!fullName || !phone || !address1) {
      throw new Error("Name, phone and address are required");
    }

    let customer = await ctx.db
      .query("customers")
      .withIndex("by_tenant_phone", (q) =>
        q.eq("tenantId", tenant._id).eq("phone", phone),
      )
      .unique();

    if (customer) {
      await ctx.db.patch(customer._id, {
        fullName,
        city: args.customer.city,
        address1,
        address2: args.customer.address2,
        notes: args.customer.notes,
      });
    } else {
      const customerId = await ctx.db.insert("customers", {
        tenantId: tenant._id,
        fullName,
        phone,
        city: args.customer.city,
        address1,
        address2: args.customer.address2,
        notes: args.customer.notes,
      });
      customer = (await ctx.db.get(customerId))!;
    }

    let subtotal = 0;
    const resolved: Array<{
      productId: Id<"products">;
      variantId?: Id<"productVariants">;
      quantity: number;
      priceInt: number;
      originalPriceInt: number;
      subtotal: number;
    }> = [];

    for (const item of args.items) {
      if (item.quantity < 1) throw new Error("Invalid quantity");
      const product = await ctx.db.get(item.productId);
      if (!product || product.tenantId !== tenant._id || product.status !== "ACTIVE") {
        throw new Error("Invalid product");
      }
      let priceInt = product.priceInt;
      if (item.variantId) {
        const variant = await ctx.db.get(item.variantId);
        if (!variant || variant.productId !== product._id) {
          throw new Error("Invalid variant");
        }
        priceInt = variant.priceInt;
      }
      const line = priceInt * item.quantity;
      subtotal += line;
      resolved.push({
        productId: product._id,
        variantId: item.variantId,
        quantity: item.quantity,
        priceInt,
        originalPriceInt: product.priceInt,
        subtotal: line,
      });
    }

    // Product price usually includes delivery; extra fee only when explicitly set.
    const deliveryFee = 0;
    const orderNumber = await nextOrderNumber(ctx, tenant._id);
    const orderId = await ctx.db.insert("orders", {
      tenantId: tenant._id,
      orderNumber,
      status: "LEAD",
      source: "website",
      customerId: customer._id,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      notes: args.customer.notes,
      statusNotes: {},
    });

    for (const item of resolved) {
      await ctx.db.insert("orderItems", {
        orderId,
        ...item,
      });
    }

    await recalcOrderTotals(ctx, orderId);

    return {
      id: orderId,
      orderNumber,
      total: subtotal + deliveryFee,
    };
  },
});
