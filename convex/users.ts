import { v } from "convex/values";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  callCenterScopes,
  departments,
  userRoles,
} from "./schema";
import {
  canAccessTenant,
  getAdminUser,
  getCurrentUser,
  requireAdmin,
} from "./lib/permissions";
import { withId } from "./lib/serialize";
import type { Doc, Id } from "./_generated/dataModel";

/** Convex `patch({ role: undefined })` does not remove optional fields — use replace. */
async function clearUserRole(ctx: MutationCtx, userId: Id<"users">) {
  const doc = await ctx.db.get(userId);
  if (!doc?.role) return;
  const { _id, _creationTime, role: _role, ...keep } = doc;
  void _id;
  void _creationTime;
  void _role;
  await ctx.db.replace(userId, keep);
}

async function findUsersByEmail(ctx: MutationCtx, email: string) {
  const exact = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .collect();
  const lower = email.toLowerCase();
  if (lower === email) return exact;
  const lowered = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", lower))
    .collect();
  const byId = new Map<string, Doc<"users">>();
  for (const u of [...exact, ...lowered]) byId.set(u._id, u);
  return [...byId.values()];
}

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const profile = user.role
      ? await ctx.db
          .query("callCenterAgentProfiles")
          .withIndex("by_user", (q) => q.eq("userId", user._id))
          .unique()
      : null;

    return {
      id: user._id,
      _id: user._id,
      email: user.email ?? null,
      name: user.name ?? null,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      role: user.role ?? null,
      tenantId: user.tenantId ?? null,
      department: user.department ?? null,
      callCenterScope: user.callCenterScope ?? null,
      assignedWarehouseIds: user.assignedWarehouseIds ?? [],
      assignedAreas: user.assignedAreas ?? [],
      assignedProjectIds: user.assignedProjectIds ?? [],
      agentProfile: profile ? withId(profile) : null,
    };
  },
});

/**
 * Recover CRM role when Convex Auth signs you into a user doc without role
 * (duplicate email rows). Moves role from a twin account onto the current user.
 */
export const bootstrapSuperAdmin = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) throw new Error("Unauthorized");

    if (user.role) {
      return { ok: true, recovered: false, alreadyHadRole: true };
    }

    const emailRaw = user.email?.trim() || null;
    const email = emailRaw?.toLowerCase() || null;

    // Prefer any CRM-role twin for this email (auth can create duplicate user docs).
    if (emailRaw && email) {
      const candidates = await findUsersByEmail(ctx, emailRaw);
      const twin = candidates.find(
        (u) =>
          u._id !== user._id &&
          !!u.role &&
          (u.email?.trim().toLowerCase() === email),
      );
      if (twin?.role) {
        await ctx.db.patch(user._id, {
          role: twin.role,
          firstName: user.firstName ?? twin.firstName,
          lastName: user.lastName ?? twin.lastName,
          name: user.name ?? twin.name,
          tenantId: user.tenantId ?? twin.tenantId,
          department: user.department ?? twin.department,
          callCenterScope: user.callCenterScope ?? twin.callCenterScope,
          assignedWarehouseIds:
            user.assignedWarehouseIds ?? twin.assignedWarehouseIds,
          assignedAreas: user.assignedAreas ?? twin.assignedAreas,
          assignedProjectIds:
            user.assignedProjectIds ?? twin.assignedProjectIds,
        });
        await clearUserRole(ctx, twin._id);
        return { ok: true, recovered: true };
      }
    }

    const existingAdmin = await ctx.db
      .query("users")
      .withIndex("by_role", (q) => q.eq("role", "SUPER_ADMIN"))
      .first();

    if (existingAdmin && existingAdmin._id !== user._id) {
      const existingEmail = existingAdmin.email?.trim().toLowerCase() || null;
      if (email && existingEmail && email === existingEmail) {
        await ctx.db.patch(user._id, {
          role: "SUPER_ADMIN",
          firstName: user.firstName ?? existingAdmin.firstName,
          lastName: user.lastName ?? existingAdmin.lastName,
          name: user.name ?? existingAdmin.name,
          tenantId: user.tenantId ?? existingAdmin.tenantId,
          assignedProjectIds:
            user.assignedProjectIds ?? existingAdmin.assignedProjectIds,
        });
        await clearUserRole(ctx, existingAdmin._id);
        return { ok: true, recovered: true };
      }
      throw new Error(
        "A SUPER_ADMIN already exists on another account. Sign in with that email or ask them to promote you.",
      );
    }

    const nameParts = (user.name ?? "").trim().split(/\s+/).filter(Boolean);
    await ctx.db.patch(user._id, {
      role: "SUPER_ADMIN",
      firstName: user.firstName ?? nameParts[0],
      lastName: user.lastName ?? (nameParts.slice(1).join(" ") || undefined),
    });

    return { ok: true, recovered: false };
  },
});

export const listStaff = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return [];

    let users;
    if (me.role === "SUPER_ADMIN") {
      if (args.tenantId) {
        users = await ctx.db
          .query("users")
          .withIndex("by_tenant", (q) => q.eq("tenantId", args.tenantId!))
          .collect();
      } else {
        users = await ctx.db.query("users").collect();
      }
    } else {
      if (!me.tenantId) return [];
      users = await ctx.db
        .query("users")
        .withIndex("by_tenant", (q) => q.eq("tenantId", me.tenantId!))
        .collect();
    }

    const rows = await Promise.all(
      users
        .filter((u) => u.role)
        .map(async (user) => {
          const profile = await ctx.db
            .query("callCenterAgentProfiles")
            .withIndex("by_user", (q) => q.eq("userId", user._id))
            .unique();
          return {
            id: user._id,
            _id: user._id,
            email: user.email ?? null,
            name: user.name ?? null,
            firstName: user.firstName ?? null,
            lastName: user.lastName ?? null,
            role: user.role ?? null,
            tenantId: user.tenantId ?? null,
            department: user.department ?? null,
            callCenterScope: user.callCenterScope ?? null,
            assignedWarehouseIds: user.assignedWarehouseIds ?? [],
            assignedAreas: user.assignedAreas ?? [],
            assignedProjectIds: user.assignedProjectIds ?? [],
            agentProfile: profile ? withId(profile) : null,
          };
        }),
    );

    return rows;
  },
});

export const updateRole = mutation({
  args: {
    userId: v.id("users"),
    role: userRoles,
    tenantId: v.optional(v.id("tenants")),
    department: v.optional(departments),
    callCenterScope: v.optional(callCenterScopes),
    assignedWarehouseIds: v.optional(v.array(v.id("warehouses"))),
    assignedAreas: v.optional(v.array(v.string())),
    assignedProjectIds: v.optional(v.array(v.id("tenants"))),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (me.role !== "SUPER_ADMIN" && me.role !== "BRAND_ADMIN") {
      throw new Error("Forbidden");
    }

    if (args.role === "SUPER_ADMIN" && me.role !== "SUPER_ADMIN") {
      throw new Error("Only SUPER_ADMIN can assign SUPER_ADMIN");
    }

    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User not found");

    const tenantId = args.tenantId ?? target.tenantId;
    if (tenantId && me.role === "BRAND_ADMIN" && !canAccessTenant(me, tenantId)) {
      throw new Error("Forbidden");
    }

    const department = args.department ?? target.department;
    const patch: Record<string, unknown> = {
      role: args.role,
      tenantId: args.tenantId,
      department: args.department,
    };

    if (department === "CALL_CENTER") {
      patch.callCenterScope = args.callCenterScope ?? target.callCenterScope;
    } else {
      patch.callCenterScope = undefined;
    }

    if (department === "DELIVERY") {
      patch.assignedWarehouseIds =
        args.assignedWarehouseIds ?? target.assignedWarehouseIds;
      patch.assignedAreas = args.assignedAreas ?? target.assignedAreas;
      patch.assignedProjectIds =
        args.assignedProjectIds ?? target.assignedProjectIds;
    } else {
      patch.assignedWarehouseIds = undefined;
      patch.assignedAreas = undefined;
      patch.assignedProjectIds = undefined;
    }

    await ctx.db.patch(args.userId, patch);
    return { ok: true };
  },
});

export const updateStaff = mutation({
  args: {
    userId: v.id("users"),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    role: v.optional(userRoles),
    tenantId: v.optional(v.id("tenants")),
    department: v.optional(departments),
    callCenterScope: v.optional(callCenterScopes),
    assignedWarehouseIds: v.optional(v.array(v.id("warehouses"))),
    assignedAreas: v.optional(v.array(v.string())),
    assignedProjectIds: v.optional(v.array(v.id("tenants"))),
    agentProfile: v.optional(
      v.object({
        couldProcess: v.optional(v.boolean()),
        workStartDate: v.optional(v.number()),
        profitConfirmed: v.optional(v.number()),
        profitUpSell: v.optional(v.number()),
        profitDownSell: v.optional(v.number()),
        profitCrossSell: v.optional(v.number()),
        profitDelivery: v.optional(v.number()),
        monthlySalary: v.optional(v.number()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const me = await requireAdmin(ctx);
    if (me.role !== "SUPER_ADMIN" && me.role !== "BRAND_ADMIN") {
      throw new Error("Forbidden");
    }

    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("User not found");

    const department = args.department ?? target.department;
    const userPatch: Record<string, unknown> = {};

    if (args.firstName !== undefined) userPatch.firstName = args.firstName;
    if (args.lastName !== undefined) userPatch.lastName = args.lastName;
    if (args.role !== undefined) {
      if (args.role === "SUPER_ADMIN" && me.role !== "SUPER_ADMIN") {
        throw new Error("Only SUPER_ADMIN can assign SUPER_ADMIN");
      }
      userPatch.role = args.role;
    }
    if (args.tenantId !== undefined) userPatch.tenantId = args.tenantId;
    if (args.department !== undefined) userPatch.department = args.department;

    if (department === "CALL_CENTER") {
      if (args.callCenterScope !== undefined) {
        userPatch.callCenterScope = args.callCenterScope;
      }
    } else if (args.department !== undefined) {
      userPatch.callCenterScope = undefined;
    }

    if (department === "DELIVERY") {
      if (args.assignedWarehouseIds !== undefined) {
        userPatch.assignedWarehouseIds = args.assignedWarehouseIds;
      }
      if (args.assignedAreas !== undefined) {
        userPatch.assignedAreas = args.assignedAreas;
      }
      if (args.assignedProjectIds !== undefined) {
        userPatch.assignedProjectIds = args.assignedProjectIds;
      }
    } else if (args.department !== undefined) {
      userPatch.assignedWarehouseIds = undefined;
      userPatch.assignedAreas = undefined;
      userPatch.assignedProjectIds = undefined;
    }

    if (Object.keys(userPatch).length > 0) {
      await ctx.db.patch(args.userId, userPatch);
    }

    if (args.agentProfile) {
      const existing = await ctx.db
        .query("callCenterAgentProfiles")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .unique();

      const defaults = {
        couldProcess: false,
        profitConfirmed: 0,
        profitUpSell: 0,
        profitDownSell: 0,
        profitCrossSell: 0,
        profitDelivery: 0,
        monthlySalary: 0,
      };

      if (existing) {
        await ctx.db.patch(existing._id, { ...args.agentProfile });
      } else {
        await ctx.db.insert("callCenterAgentProfiles", {
          userId: args.userId,
          ...defaults,
          ...args.agentProfile,
          couldProcess: args.agentProfile.couldProcess ?? defaults.couldProcess,
          profitConfirmed:
            args.agentProfile.profitConfirmed ?? defaults.profitConfirmed,
          profitUpSell: args.agentProfile.profitUpSell ?? defaults.profitUpSell,
          profitDownSell:
            args.agentProfile.profitDownSell ?? defaults.profitDownSell,
          profitCrossSell:
            args.agentProfile.profitCrossSell ?? defaults.profitCrossSell,
          profitDelivery:
            args.agentProfile.profitDelivery ?? defaults.profitDelivery,
          monthlySalary:
            args.agentProfile.monthlySalary ?? defaults.monthlySalary,
        });
      }
    }

    return { ok: true };
  },
});
