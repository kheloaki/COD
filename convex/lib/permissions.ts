import { getAuthUserId } from "@convex-dev/auth/server";
import { QueryCtx, MutationCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import {
  DELIVERY_LIST_STATUSES,
  FOLLOW_UP_STATUSES,
  matchesDeliveryAgentScope,
  OrderListFilterArgs,
} from "./orderHelpers";

type Ctx = QueryCtx | MutationCtx;

export async function getCurrentUser(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  return await ctx.db.get(userId);
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

/** Returns null when signed in but not yet assigned a CRM role. */
export async function getAdminUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const user = await getCurrentUser(ctx);
  if (!user?.role) return null;
  return user;
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  const user = await getAdminUser(ctx);
  if (!user) {
    throw new Error("Forbidden: no role assigned");
  }
  return user;
}

export function canAccessTenant(
  user: Doc<"users">,
  tenantId: Id<"tenants">,
): boolean {
  if (user.role === "SUPER_ADMIN") return true;
  if (user.tenantId === tenantId) return true;
  return (user.assignedProjectIds ?? []).includes(tenantId);
}

export async function resolveTenantFilter(
  ctx: Ctx,
  user: Doc<"users">,
  tenantId?: Id<"tenants">,
): Promise<Id<"tenants">[] | "all"> {
  if (user.role === "SUPER_ADMIN") {
    if (tenantId) return [tenantId];
    return "all";
  }
  if (!user.tenantId) {
    throw new Error("No tenant assigned");
  }
  return [user.tenantId];
}

export type AgentOrderFilterArgs = OrderListFilterArgs & {
  from?: number;
  to?: number;
};

/** Apply Celia-style agent scoping to an in-memory order list. */
export async function filterOrdersForAgent(
  ctx: Ctx,
  user: Doc<"users">,
  orders: Doc<"orders">[],
  args: AgentOrderFilterArgs,
): Promise<Doc<"orders">[]> {
  let filtered = orders;

  if (args.from != null) {
    filtered = filtered.filter((o) => o._creationTime >= args.from!);
  }
  if (args.to != null) {
    filtered = filtered.filter((o) => o._creationTime <= args.to!);
  }

  if (args.department === "delivery") {
    filtered = filtered.filter((o) =>
      (DELIVERY_LIST_STATUSES as readonly string[]).includes(o.status),
    );

    if (user.role === "AGENT" && user.department === "DELIVERY") {
      const projectIds = user.assignedProjectIds ?? [];
      const warehouseIds = user.assignedWarehouseIds ?? [];
      const areas = user.assignedAreas ?? [];

      if (
        projectIds.length === 0 &&
        warehouseIds.length === 0 &&
        areas.length === 0
      ) {
        return [];
      }

      const customerCache = new Map<Id<"customers">, Doc<"customers"> | null>();
      const results: Doc<"orders">[] = [];

      for (const order of filtered) {
        if (projectIds.length > 0 && !projectIds.includes(order.tenantId)) {
          continue;
        }

        let customer = customerCache.get(order.customerId);
        if (customer === undefined) {
          customer = await ctx.db.get(order.customerId);
          customerCache.set(order.customerId, customer);
        }

        if (matchesDeliveryAgentScope(order, customer, user, "delivery")) {
          results.push(order);
        }
      }
      filtered = results;
    }
  } else if (args.department === "call_center") {
    if (user.role === "AGENT" && user.callCenterScope === "FOLLOW_UP_ONLY") {
      filtered = filtered.filter((o) =>
        (FOLLOW_UP_STATUSES as readonly string[]).includes(o.status),
      );
    } else if (
      user.role === "AGENT" &&
      user.callCenterScope === "CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY"
    ) {
      if (args.view === "to_confirm") {
        filtered = filtered.filter((o) => o.status === "LEAD");
      } else if (args.view === "follow_up") {
        filtered = filtered.filter((o) =>
          (FOLLOW_UP_STATUSES as readonly string[]).includes(o.status),
        );
      }
    }
  }

  if (args.status) {
    filtered = filtered.filter((o) => o.status === args.status);
  }

  return filtered;
}
