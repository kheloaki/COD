import { v } from "convex/values";
import { query } from "./_generated/server";
import { CONFIRMED_STATUSES } from "./lib/orderHelpers";
import {
  getAdminUser,
  resolveTenantFilter,
} from "./lib/permissions";

function computeMetrics(orders: Array<{ status: string; total: number; customerId: string }>) {
  const totalOrders = orders.length;
  const confirmedOrders = orders.filter((o) =>
    (CONFIRMED_STATUSES as readonly string[]).includes(o.status),
  ).length;
  const deliveredOrders = orders.filter((o) => o.status === "DELIVERED").length;
  const totalSales = orders
    .filter((o) => o.status === "DELIVERED")
    .reduce((sum, o) => sum + o.total, 0);
  const uniqueCustomers = new Set(orders.map((o) => o.customerId)).size;

  return {
    totalOrders,
    confirmedOrders,
    deliveredOrders,
    totalSales,
    confirmationRate: totalOrders > 0 ? (confirmedOrders / totalOrders) * 100 : 0,
    deliveryRate:
      confirmedOrders > 0 ? (deliveredOrders / confirmedOrders) * 100 : 0,
    averageOrderValue:
      deliveredOrders > 0 ? totalSales / deliveredOrders : 0,
    uniqueCustomers,
  };
}

function percentChange(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100;
  return ((current - previous) / previous) * 100;
}

export const metrics = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    startDate: v.optional(v.number()),
    endDate: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const empty = {
      metrics: {
        totalOrders: 0,
        confirmedOrders: 0,
        deliveredOrders: 0,
        totalSales: 0,
        confirmationRate: 0,
        deliveryRate: 0,
        averageOrderValue: 0,
        uniqueCustomers: 0,
      },
      changes: {
        totalOrders: 0,
        confirmedOrders: 0,
        deliveredOrders: 0,
        totalSales: 0,
        confirmationRate: 0,
        deliveryRate: 0,
        averageOrderValue: 0,
        uniqueCustomers: 0,
      },
      statusBreakdown: {
        lead: 0,
        confirmed: 0,
        shipped: 0,
        delivered: 0,
        refused: 0,
        returned: 0,
      },
      period: { startDate: null as string | null, endDate: null as string | null },
    };

    const me = await getAdminUser(ctx);
    if (!me) return empty;

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);

    const end = args.endDate ?? Date.now();
    const start = args.startDate ?? end - 30 * 24 * 60 * 60 * 1000;
    const periodLength = end - start;
    const prevStart = start - periodLength;
    const prevEnd = start;

    let allOrders;
    if (tenants === "all") {
      allOrders = await ctx.db.query("orders").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("orders")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .collect(),
        ),
      );
      allOrders = batches.flat();
    }

    const currentOrders = allOrders.filter(
      (o) => o._creationTime >= start && o._creationTime <= end,
    );
    const previousOrders = allOrders.filter(
      (o) => o._creationTime >= prevStart && o._creationTime < prevEnd,
    );

    const current = computeMetrics(currentOrders);
    const previous = computeMetrics(previousOrders);

    const statusBreakdown = {
      lead: currentOrders.filter((o) => o.status === "LEAD").length,
      confirmed: currentOrders.filter((o) => o.status === "CONFIRMED").length,
      shipped: currentOrders.filter((o) => o.status === "SHIPPED").length,
      delivered: currentOrders.filter((o) => o.status === "DELIVERED").length,
      refused: currentOrders.filter((o) => o.status === "REFUSED").length,
      returned: currentOrders.filter((o) => o.status === "RETURNED").length,
    };

    return {
      metrics: current,
      changes: {
        totalOrders: percentChange(current.totalOrders, previous.totalOrders),
        confirmedOrders: percentChange(
          current.confirmedOrders,
          previous.confirmedOrders,
        ),
        deliveredOrders: percentChange(
          current.deliveredOrders,
          previous.deliveredOrders,
        ),
        totalSales: percentChange(current.totalSales, previous.totalSales),
        confirmationRate: percentChange(
          current.confirmationRate,
          previous.confirmationRate,
        ),
        deliveryRate: percentChange(
          current.deliveryRate,
          previous.deliveryRate,
        ),
        averageOrderValue: percentChange(
          current.averageOrderValue,
          previous.averageOrderValue,
        ),
        uniqueCustomers: percentChange(
          current.uniqueCustomers,
          previous.uniqueCustomers,
        ),
      },
      statusBreakdown,
      period: {
        startDate: new Date(start).toISOString(),
        endDate: new Date(end).toISOString(),
      },
    };
  },
});

export const weekly = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) {
      return {
        days: [] as Array<{
          date: string;
          totalLeads: number;
          totalDelivered: number;
          totalOrders: number;
          successRate: number;
          revenue: number;
        }>,
      };
    }

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const start = now - 6 * dayMs;

    let allOrders;
    if (tenants === "all") {
      allOrders = await ctx.db.query("orders").collect();
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("orders")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .collect(),
        ),
      );
      allOrders = batches.flat();
    }

    const days = [];
    for (let i = 0; i < 7; i++) {
      const dayStart = start + i * dayMs;
      const dayEnd = dayStart + dayMs;
      const dayOrders = allOrders.filter(
        (o) => o._creationTime >= dayStart && o._creationTime < dayEnd,
      );

      const totalLeads = dayOrders.filter((o) => o.status === "LEAD").length;
      const totalDelivered = dayOrders.filter(
        (o) => o.status === "DELIVERED",
      ).length;
      const totalOrders = dayOrders.length;
      const revenue = dayOrders
        .filter((o) => o.status === "DELIVERED")
        .reduce((sum, o) => sum + o.total, 0);

      days.push({
        date: new Date(dayStart).toISOString().slice(0, 10),
        totalLeads,
        totalDelivered,
        totalOrders,
        successRate: totalOrders > 0 ? (totalDelivered / totalOrders) * 100 : 0,
        revenue,
      });
    }

    return { days };
  },
});

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function bucketKey(
  ms: number,
  grain: "day" | "week" | "month",
): { key: string; label: string } {
  const d = new Date(ms);
  if (grain === "month") {
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
    };
  }
  if (grain === "week") {
    const day = startOfDay(ms);
    const dt = new Date(day);
    const dow = dt.getDay();
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    dt.setDate(dt.getDate() + mondayOffset);
    const key = dt.toISOString().slice(0, 10);
    return {
      key,
      label: dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    };
  }
  const key = new Date(startOfDay(ms)).toISOString().slice(0, 10);
  return {
    key,
    label: new Date(startOfDay(ms)).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
  };
}

/** Sales series, sources, and recent orders for the dashboard charts. */
export const analytics = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    startDate: v.optional(v.number()),
    endDate: v.optional(v.number()),
    grain: v.optional(
      v.union(v.literal("day"), v.literal("week"), v.literal("month")),
    ),
  },
  handler: async (ctx, args) => {
    const empty = {
      series: [] as Array<{ name: string; value: number; orders: number }>,
      bySource: [] as Array<{ source: string; count: number }>,
      recentOrders: [] as Array<{
        id: string;
        orderNumber: string;
        createdAt: string;
        status: string;
        total: number;
        source: string | null;
        customerName: string;
        productTitle: string;
      }>,
    };

    const me = await getAdminUser(ctx);
    if (!me) return empty;

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const end = args.endDate ?? Date.now();
    const start = args.startDate ?? end - 30 * 24 * 60 * 60 * 1000;
    const grain = args.grain ?? "day";

    let allOrders;
    if (tenants === "all") {
      allOrders = await ctx.db.query("orders").order("desc").collect();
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
      allOrders = batches
        .flat()
        .sort((a, b) => b._creationTime - a._creationTime);
    }

    const inPeriod = allOrders.filter(
      (o) => o._creationTime >= start && o._creationTime <= end,
    );

    const seriesMap = new Map<
      string,
      { label: string; value: number; orders: number; sort: number }
    >();

    // Seed empty buckets across the range so the chart isn't sparse
    const stepMs =
      grain === "month"
        ? 30 * 24 * 60 * 60 * 1000
        : grain === "week"
          ? 7 * 24 * 60 * 60 * 1000
          : 24 * 60 * 60 * 1000;
    for (let t = start; t <= end; t += stepMs) {
      const { key, label } = bucketKey(t, grain);
      if (!seriesMap.has(key)) {
        seriesMap.set(key, { label, value: 0, orders: 0, sort: t });
      }
    }

    for (const order of inPeriod) {
      const { key, label } = bucketKey(order._creationTime, grain);
      const row = seriesMap.get(key) ?? {
        label,
        value: 0,
        orders: 0,
        sort: order._creationTime,
      };
      row.orders += 1;
      if (order.status === "DELIVERED") {
        row.value += order.total;
      }
      seriesMap.set(key, row);
    }

    const series = [...seriesMap.entries()]
      .sort((a, b) => a[1].sort - b[1].sort)
      .map(([, row]) => ({
        name: row.label,
        value: row.value,
        orders: row.orders,
      }));

    const sourceCounts = new Map<string, number>();
    for (const order of inPeriod) {
      const src = (order.source || "unknown").trim() || "unknown";
      sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);
    }
    const bySource = [...sourceCounts.entries()]
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count);

    const recentSlice = inPeriod.slice(0, 8);
    const recentOrders = await Promise.all(
      recentSlice.map(async (order) => {
        const [customer, items] = await Promise.all([
          ctx.db.get(order.customerId),
          ctx.db
            .query("orderItems")
            .withIndex("by_order", (q) => q.eq("orderId", order._id))
            .collect(),
        ]);
        let productTitle = "—";
        if (items[0]) {
          const product = await ctx.db.get(items[0].productId);
          productTitle = product?.title ?? "—";
          if (items.length > 1) {
            productTitle = `${productTitle} +${items.length - 1}`;
          }
        }
        return {
          id: order._id,
          orderNumber: order.orderNumber,
          createdAt: new Date(order._creationTime).toISOString(),
          status: order.status,
          total: order.total,
          source: order.source ?? null,
          customerName: customer?.fullName ?? "—",
          productTitle,
        };
      }),
    );

    return { series, bySource, recentOrders };
  },
});

/** Lightweight counts for admin nav badges. */
export const navCounts = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return { orders: 0, customers: 0 };

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);

    let orders;
    let customers;
    if (tenants === "all") {
      orders = await ctx.db.query("orders").collect();
      customers = await ctx.db.query("customers").collect();
    } else {
      const [orderBatches, customerBatches] = await Promise.all([
        Promise.all(
          tenants.map((tenantId) =>
            ctx.db
              .query("orders")
              .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
              .collect(),
          ),
        ),
        Promise.all(
          tenants.map((tenantId) =>
            ctx.db
              .query("customers")
              .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
              .collect(),
          ),
        ),
      ]);
      orders = orderBatches.flat();
      customers = customerBatches.flat();
    }

    return { orders: orders.length, customers: customers.length };
  },
});
