import { MutationCtx, QueryCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
type Ctx = QueryCtx | MutationCtx;

export async function nextOrderNumber(
  ctx: Ctx,
  tenantId: Id<"tenants">,
): Promise<string> {
  const orders = await ctx.db
    .query("orders")
    .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
    .collect();

  let maxNum = 0;
  for (const order of orders) {
    const match = order.orderNumber.match(/^ORD-(\d+)$/);
    if (match) {
      maxNum = Math.max(maxNum, parseInt(match[1], 10));
    }
  }
  return `ORD-${String(maxNum + 1).padStart(3, "0")}`;
}

export async function recalcOrderTotals(ctx: MutationCtx, orderId: Id<"orders">) {
  const order = await ctx.db.get(orderId);
  if (!order) throw new Error("Order not found");

  const items = await ctx.db
    .query("orderItems")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .collect();

  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const total = subtotal + order.deliveryFee;

  await ctx.db.patch(orderId, { subtotal, total });
  return { subtotal, total };
}

export function stampAgentOnStatusNotes(
  current: Record<string, string>,
  user: Doc<"users">,
): Record<string, string> {
  const name =
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.name ||
    user.email?.split("@")[0] ||
    "Agent";
  return {
    ...current,
    agent_clerk_id: user._id,
    processed_by_clerk_id: user._id,
    agent_name: name,
    processed_by_name: name,
  };
}

export const CONFIRMED_STATUSES = ["CONFIRMED", "SHIPPED", "DELIVERED"] as const;
export const DELIVERY_LIST_STATUSES = ["CONFIRMED", "SHIPPED"] as const;
export const FOLLOW_UP_STATUSES = ["CONFIRMED", "SHIPPED", "DELIVERED"] as const;

export type OrderStatus =
  | "LEAD"
  | "CONFIRMED"
  | "SHIPPED"
  | "DELIVERED"
  | "REFUSED"
  | "RETURNED";

export type OrderListFilterArgs = {
  department?: "call_center" | "delivery";
  view?: "to_confirm" | "follow_up";
  status?: OrderStatus;
};

export function matchesDepartmentStatusFilter(
  order: Doc<"orders">,
  user: Doc<"users">,
  args: OrderListFilterArgs,
): boolean {
  if (!args.department) return true;

  if (args.department === "call_center") {
    if (user.role === "AGENT" && user.callCenterScope === "FOLLOW_UP_ONLY") {
      return (FOLLOW_UP_STATUSES as readonly string[]).includes(order.status);
    }
    if (
      user.role === "AGENT" &&
      user.callCenterScope === "CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY"
    ) {
      if (args.view === "to_confirm") return order.status === "LEAD";
      if (args.view === "follow_up") {
        return (FOLLOW_UP_STATUSES as readonly string[]).includes(order.status);
      }
    }
    return true;
  }

  if (args.department === "delivery") {
    if (!(DELIVERY_LIST_STATUSES as readonly string[]).includes(order.status)) {
      return false;
    }
    return true;
  }

  return true;
}

export function matchesDeliveryAgentScope(
  order: Doc<"orders">,
  customer: Doc<"customers"> | null,
  user: Doc<"users">,
  department?: string,
): boolean {
  if (department !== "delivery") return true;
  if (user.role !== "AGENT" || user.department !== "DELIVERY") return true;

  const projectIds = user.assignedProjectIds ?? [];
  const warehouseIds = user.assignedWarehouseIds ?? [];
  const areas = user.assignedAreas ?? [];

  if (projectIds.length > 0 && !projectIds.includes(order.tenantId)) {
    return false;
  }

  if (warehouseIds.length === 0 && areas.length === 0) {
    if (projectIds.length === 0) return false;
    return true;
  }

  const warehouseMatch =
    warehouseIds.length > 0 &&
    order.warehouseId != null &&
    warehouseIds.includes(order.warehouseId);

  const areaMatch =
    areas.length > 0 &&
    customer?.city != null &&
    areas.includes(customer.city);

  return warehouseMatch || areaMatch;
}
