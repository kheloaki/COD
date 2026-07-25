import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { orderStatuses } from "./schema";
import {
  canAccessTenant,
  filterOrdersForAgent,
  getAdminUser,
  requireAdmin,
  resolveTenantFilter,
} from "./lib/permissions";
import {
  nextOrderNumber,
  recalcOrderTotals,
  stampAgentOnStatusNotes,
  CONFIRMED_STATUSES,
} from "./lib/orderHelpers";
import { docWithMeta, isoTime, withId } from "./lib/serialize";
import { Doc, Id } from "./_generated/dataModel";
import { MutationCtx } from "./_generated/server";

const customerInput = v.object({
  fullName: v.string(),
  phone: v.string(),
  city: v.optional(v.string()),
  address1: v.string(),
  address2: v.optional(v.string()),
  notes: v.optional(v.string()),
});

const itemInput = v.object({
  productId: v.id("products"),
  variantId: v.optional(v.id("productVariants")),
  quantity: v.number(),
  priceInt: v.optional(v.number()),
  notes: v.optional(v.string()),
});

async function upsertCustomer(
  ctx: MutationCtx,
  tenantId: Id<"tenants">,
  customer: {
    fullName: string;
    phone: string;
    city?: string;
    address1: string;
    address2?: string;
    notes?: string;
  },
) {
  let customerDoc = await ctx.db
    .query("customers")
    .withIndex("by_tenant_phone", (q) =>
      q.eq("tenantId", tenantId).eq("phone", customer.phone),
    )
    .unique();

  if (customerDoc) {
    await ctx.db.patch(customerDoc._id, {
      fullName: customer.fullName,
      city: customer.city,
      address1: customer.address1,
      address2: customer.address2,
      notes: customer.notes,
    });
    customerDoc = (await ctx.db.get(customerDoc._id))!;
  } else {
    const customerId = await ctx.db.insert("customers", {
      tenantId,
      ...customer,
    });
    customerDoc = (await ctx.db.get(customerId))!;
  }
  return customerDoc;
}

async function resolveItemPrice(
  ctx: MutationCtx,
  tenantId: Id<"tenants">,
  item: {
    productId: Id<"products">;
    variantId?: Id<"productVariants">;
    quantity: number;
    priceInt?: number;
  },
) {
  const product = await ctx.db.get(item.productId);
  if (!product || product.tenantId !== tenantId) {
    throw new Error("Invalid product");
  }

  let priceInt = item.priceInt;
  let originalPriceInt = product.priceInt;

  if (item.variantId) {
    const variant = await ctx.db.get(item.variantId);
    if (!variant || variant.productId !== product._id) {
      throw new Error("Invalid variant");
    }
    priceInt = priceInt ?? variant.priceInt;
    originalPriceInt = variant.priceInt;
  } else {
    priceInt = priceInt ?? product.priceInt;
  }

  const lineSubtotal = priceInt * item.quantity;
  return {
    productId: product._id,
    variantId: item.variantId,
    quantity: item.quantity,
    priceInt,
    originalPriceInt,
    subtotal: lineSubtotal,
  };
}

function formatOrderListRow(
  order: Doc<"orders">,
  extras: {
    customer: Doc<"customers"> | null;
    tenant: Doc<"tenants"> | null;
    warehouse: Doc<"warehouses"> | null;
    items: Array<{ product: Doc<"products"> | null } & Record<string, unknown>>;
  },
) {
  return {
    ...docWithMeta(order),
    callbackTime: isoTime(order.callbackTime),
    customer: extras.customer ? withId(extras.customer) : null,
    tenant: extras.tenant
      ? {
          id: extras.tenant._id,
          name: extras.tenant.name,
          slug: extras.tenant.slug,
          currency: extras.tenant.currency,
          currencySymbol: extras.tenant.currencySymbol ?? null,
          currencyPosition: extras.tenant.currencyPosition,
        }
      : null,
    tenantName: extras.tenant?.name ?? null,
    warehouse: extras.warehouse
      ? {
          id: extras.warehouse._id,
          name: extras.warehouse.name,
          city: extras.warehouse.city,
        }
      : null,
    items: extras.items,
  };
}

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    status: v.optional(orderStatuses),
    department: v.optional(
      v.union(v.literal("call_center"), v.literal("delivery")),
    ),
    view: v.optional(
      v.union(v.literal("to_confirm"), v.literal("follow_up")),
    ),
    limit: v.optional(v.number()),
    page: v.optional(v.number()),
    from: v.optional(v.number()),
    to: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) {
      return { orders: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
    }

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const limit = args.limit ?? 20;
    const page = args.page ?? 1;

    let orders;
    if (tenants === "all") {
      orders = await ctx.db.query("orders").order("desc").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("orders")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .order("desc")
            .collect(),
        ),
      );
      orders = batches
        .flat()
        .sort((a, b) => b._creationTime - a._creationTime);
    }

    orders = await filterOrdersForAgent(ctx, me, orders, {
      department: args.department,
      view: args.view,
      status: args.status,
      from: args.from,
      to: args.to,
    });

    const total = orders.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paged = orders.slice((page - 1) * limit, page * limit);

    const rows = await Promise.all(
      paged.map(async (order) => {
        const [customer, tenant, warehouse, items] = await Promise.all([
          ctx.db.get(order.customerId),
          ctx.db.get(order.tenantId),
          order.warehouseId ? ctx.db.get(order.warehouseId) : null,
          ctx.db
            .query("orderItems")
            .withIndex("by_order", (q) => q.eq("orderId", order._id))
            .collect(),
        ]);

        const itemsWithProducts = await Promise.all(
          items.map(async (item) => ({
            ...withId(item),
            product: await ctx.db.get(item.productId),
          })),
        );

        return formatOrderListRow(order, {
          customer,
          tenant,
          warehouse,
          items: itemsWithProducts,
        });
      }),
    );

    return {
      orders: rows,
      pagination: { page, limit, total, totalPages },
    };
  },
});

export const get = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;

    const order = await ctx.db.get(args.orderId);
    if (!order) return null;
    if (!canAccessTenant(me, order.tenantId)) {
      throw new Error("Forbidden");
    }

    const [customer, items, shipments, warehouse, tenant] = await Promise.all([
      ctx.db.get(order.customerId),
      ctx.db
        .query("orderItems")
        .withIndex("by_order", (q) => q.eq("orderId", order._id))
        .collect(),
      ctx.db
        .query("shipments")
        .withIndex("by_order", (q) => q.eq("orderId", order._id))
        .collect(),
      order.warehouseId ? ctx.db.get(order.warehouseId) : null,
      ctx.db.get(order.tenantId),
    ]);

    const itemsWithDetails = await Promise.all(
      items.map(async (item) => {
        const [product, variant] = await Promise.all([
          ctx.db.get(item.productId),
          item.variantId ? ctx.db.get(item.variantId) : null,
        ]);
        const allProductMedia = product
          ? await ctx.db
              .query("media")
              .withIndex("by_product", (q) => q.eq("productId", product._id))
              .collect()
          : [];
        // Product gallery only (exclude media assigned to a specific variant)
        const productMedia = allProductMedia
          .filter((m) => !m.variantId)
          .sort((a, b) => a.position - b.position);
        const variantMedia = variant
          ? (
              await ctx.db
                .query("media")
                .withIndex("by_variant", (q) => q.eq("variantId", variant._id))
                .collect()
            ).sort((a, b) => a.position - b.position)
          : [];
        return {
          ...withId(item),
          product: product
            ? { ...withId(product), media: productMedia.map(withId) }
            : null,
          variant: variant
            ? { ...withId(variant), media: variantMedia.map(withId) }
            : null,
        };
      }),
    );

    return {
      ...docWithMeta(order),
      callbackTime: isoTime(order.callbackTime),
      customer: customer ? withId(customer) : null,
      tenant: tenant ? withId(tenant) : null,
      warehouse: warehouse ? withId(warehouse) : null,
      items: itemsWithDetails,
      shipments: shipments.map((s) => ({
        ...withId(s),
        shippedAt: isoTime(s.shippedAt),
        deliveredAt: isoTime(s.deliveredAt),
      })),
    };
  },
});

export const metrics = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    from: v.optional(v.number()),
    to: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const empty = {
      total: 0,
      byStatus: {
        LEAD: 0,
        CONFIRMED: 0,
        SHIPPED: 0,
        DELIVERED: 0,
        REFUSED: 0,
        RETURNED: 0,
      },
      deliveredRevenue: 0,
      confirmationRate: 0,
      deliveryRate: 0,
      confirmedOrders: 0,
      deliveredOrders: 0,
      averageOrderValue: 0,
    };

    const me = await getAdminUser(ctx);
    if (!me) return empty;

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);

    let orders;
    if (tenants === "all") {
      orders = await ctx.db.query("orders").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("orders")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .collect(),
        ),
      );
      orders = batches.flat();
    }

    if (args.from != null) {
      orders = orders.filter((o) => o._creationTime >= args.from!);
    }
    if (args.to != null) {
      orders = orders.filter((o) => o._creationTime <= args.to!);
    }

    const byStatus = {
      LEAD: 0,
      CONFIRMED: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      REFUSED: 0,
      RETURNED: 0,
    };

    let revenue = 0;
    let confirmedOrders = 0;
    let deliveredOrders = 0;

    for (const order of orders) {
      byStatus[order.status] += 1;
      if ((CONFIRMED_STATUSES as readonly string[]).includes(order.status)) {
        confirmedOrders += 1;
      }
      if (order.status === "DELIVERED") {
        deliveredOrders += 1;
        revenue += order.total;
      }
    }

    return {
      total: orders.length,
      byStatus,
      deliveredRevenue: revenue,
      confirmedOrders,
      deliveredOrders,
      confirmationRate:
        orders.length === 0 ? 0 : confirmedOrders / orders.length,
      deliveryRate:
        confirmedOrders === 0 ? 0 : deliveredOrders / confirmedOrders,
      averageOrderValue:
        deliveredOrders === 0 ? 0 : revenue / deliveredOrders,
    };
  },
});

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    customer: customerInput,
    items: v.array(itemInput),
    source: v.optional(v.string()),
    notes: v.optional(v.string()),
    deliveryFee: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (!canAccessTenant(me, args.tenantId)) {
      throw new Error("Forbidden");
    }
    if (args.items.length === 0) {
      throw new Error("At least one item required");
    }

    const customer = await upsertCustomer(ctx, args.tenantId, args.customer);

    let subtotal = 0;
    const resolvedItems = [];
    for (const item of args.items) {
      const resolved = await resolveItemPrice(ctx, args.tenantId, item);
      subtotal += resolved.subtotal;
      resolvedItems.push(resolved);
    }

    const deliveryFee = args.deliveryFee ?? 0;
    const orderId = await ctx.db.insert("orders", {
      tenantId: args.tenantId,
      orderNumber: await nextOrderNumber(ctx, args.tenantId),
      status: "LEAD",
      source: args.source ?? "manual",
      customerId: customer._id,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      notes: args.notes,
      statusNotes: {},
    });

    for (const item of resolvedItems) {
      await ctx.db.insert("orderItems", {
        orderId,
        ...item,
        notes: args.items.find(
          (i) =>
            i.productId === item.productId && i.variantId === item.variantId,
        )?.notes,
      });
    }

    return { id: orderId, orderId };
  },
});

export const updateStatus = mutation({
  args: {
    orderId: v.id("orders"),
    status: orderStatuses,
    notes: v.optional(v.string()),
    warehouseId: v.optional(v.id("warehouses")),
    callbackTime: v.optional(v.number()),
    statusNotes: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    if (!canAccessTenant(me, order.tenantId)) {
      throw new Error("Forbidden");
    }

    const mergedNotes = stampAgentOnStatusNotes(
      {
        ...(order.statusNotes ?? {}),
        ...(args.statusNotes ?? {}),
        ...(args.notes ? { [args.status]: args.notes } : {}),
      },
      me,
    );

    await ctx.db.patch(args.orderId, {
      status: args.status,
      statusNotes: mergedNotes,
      notes: args.notes ?? order.notes,
      warehouseId: args.warehouseId ?? order.warehouseId,
      callbackTime: args.callbackTime ?? order.callbackTime,
      assignedAgentId: me._id,
    });

    return { ok: true };
  },
});

export const confirm = mutation({
  args: {
    orderId: v.id("orders"),
    warehouseId: v.id("warehouses"),
    customer: v.optional(customerInput),
    notes: v.optional(v.string()),
    statusNotes: v.optional(v.record(v.string(), v.string())),
    callbackTime: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    if (!canAccessTenant(me, order.tenantId)) {
      throw new Error("Forbidden");
    }
    if (order.status !== "LEAD") {
      throw new Error("Only LEAD orders can be confirmed");
    }

    const warehouse = await ctx.db.get(args.warehouseId);
    if (!warehouse || warehouse.tenantId !== order.tenantId) {
      throw new Error("Invalid warehouse");
    }

    if (args.customer) {
      await upsertCustomer(ctx, order.tenantId, args.customer);
      const updated = await ctx.db
        .query("customers")
        .withIndex("by_tenant_phone", (q) =>
          q.eq("tenantId", order.tenantId).eq("phone", args.customer!.phone),
        )
        .unique();
      if (updated) {
        await ctx.db.patch(order._id, { customerId: updated._id });
      }
    }

    const statusNotes = stampAgentOnStatusNotes(
      {
        ...(order.statusNotes ?? {}),
        ...(args.statusNotes ?? {}),
        CONFIRMED: args.notes ?? "Confirmed",
      },
      me,
    );

    await ctx.db.patch(args.orderId, {
      status: "CONFIRMED",
      warehouseId: args.warehouseId,
      statusNotes,
      notes: args.notes ?? order.notes,
      callbackTime: args.callbackTime ?? order.callbackTime,
      assignedAgentId: me._id,
    });

    return { ok: true };
  },
});

export const update = mutation({
  args: {
    orderId: v.id("orders"),
    notes: v.optional(v.string()),
    callbackTime: v.optional(v.union(v.number(), v.null())),
    statusNotes: v.optional(v.record(v.string(), v.string())),
    customer: v.optional(
      v.object({
        fullName: v.optional(v.string()),
        phone: v.optional(v.string()),
        city: v.optional(v.string()),
        address1: v.optional(v.string()),
        address2: v.optional(v.string()),
        notes: v.optional(v.string()),
      }),
    ),
    warehouseId: v.optional(v.id("warehouses")),
    deliveryFee: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    if (!canAccessTenant(me, order.tenantId)) {
      throw new Error("Forbidden");
    }

    if (args.customer) {
      const existing = await ctx.db.get(order.customerId);
      if (existing) {
        await ctx.db.patch(existing._id, args.customer);
      }
    }

    if (args.warehouseId) {
      const warehouse = await ctx.db.get(args.warehouseId);
      if (!warehouse || warehouse.tenantId !== order.tenantId) {
        throw new Error("Invalid warehouse");
      }
    }

    const statusNotes = args.statusNotes
      ? stampAgentOnStatusNotes(
          { ...(order.statusNotes ?? {}), ...args.statusNotes },
          me,
        )
      : order.statusNotes;

    const deliveryFee = args.deliveryFee ?? order.deliveryFee;
    const patch: Record<string, unknown> = {
      notes: args.notes ?? order.notes,
      statusNotes,
      warehouseId: args.warehouseId ?? order.warehouseId,
      deliveryFee,
      total: order.subtotal + deliveryFee,
      assignedAgentId: me._id,
    };

    if (args.callbackTime !== undefined) {
      patch.callbackTime = args.callbackTime ?? undefined;
    }

    await ctx.db.patch(args.orderId, patch);
    return { ok: true };
  },
});

export const addItem = mutation({
  args: {
    orderId: v.id("orders"),
    productId: v.id("products"),
    variantId: v.optional(v.id("productVariants")),
    quantity: v.number(),
    priceInt: v.optional(v.number()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    if (!canAccessTenant(me, order.tenantId)) {
      throw new Error("Forbidden");
    }
    if (!["LEAD", "CONFIRMED"].includes(order.status)) {
      throw new Error("Items can only be added to LEAD or CONFIRMED orders");
    }

    const resolved = await resolveItemPrice(ctx, order.tenantId, args);
    await ctx.db.insert("orderItems", {
      orderId: args.orderId,
      ...resolved,
      notes: args.notes,
    });

    await recalcOrderTotals(ctx, args.orderId);
    return { ok: true };
  },
});

export const updateItem = mutation({
  args: {
    itemId: v.id("orderItems"),
    quantity: v.optional(v.number()),
    priceInt: v.optional(v.number()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Item not found");

    const order = await ctx.db.get(item.orderId);
    if (!order) throw new Error("Order not found");
    if (!canAccessTenant(me, order.tenantId)) {
      throw new Error("Forbidden");
    }
    if (!["LEAD", "CONFIRMED"].includes(order.status)) {
      throw new Error("Items can only be updated on LEAD or CONFIRMED orders");
    }

    const quantity = args.quantity ?? item.quantity;
    const priceInt = args.priceInt ?? item.priceInt;
    await ctx.db.patch(args.itemId, {
      quantity,
      priceInt,
      subtotal: quantity * priceInt,
      notes: args.notes ?? item.notes,
    });

    await recalcOrderTotals(ctx, item.orderId);
    return { ok: true };
  },
});

export const removeItem = mutation({
  args: { itemId: v.id("orderItems") },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Item not found");

    const order = await ctx.db.get(item.orderId);
    if (!order) throw new Error("Order not found");
    if (!canAccessTenant(me, order.tenantId)) {
      throw new Error("Forbidden");
    }
    if (!["LEAD", "CONFIRMED"].includes(order.status)) {
      throw new Error("Items can only be removed from LEAD or CONFIRMED orders");
    }

    await ctx.db.delete(args.itemId);
    await recalcOrderTotals(ctx, item.orderId);
    return { ok: true };
  },
});
