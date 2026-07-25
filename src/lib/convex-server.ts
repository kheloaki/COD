import { fetchAction, fetchMutation, fetchQuery } from "convex/nextjs";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { NextResponse } from "next/server";
import type {
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id, TableNames } from "../../convex/_generated/dataModel";

export type { Id };

export { api };

export async function convexToken() {
  return await convexAuthNextjsToken();
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function q<
  Ref extends FunctionReference<"query", "public">,
>(
  fn: Ref,
  args: FunctionArgs<Ref>,
): Promise<FunctionReturnType<Ref>> {
  const token = await convexToken();
  if (!token) throw new ApiError(401, "Unauthorized");
  return fetchQuery(fn, args, { token });
}

export async function m<
  Ref extends FunctionReference<"mutation", "public">,
>(
  fn: Ref,
  args: FunctionArgs<Ref>,
): Promise<FunctionReturnType<Ref>> {
  const token = await convexToken();
  if (!token) throw new ApiError(401, "Unauthorized");
  return fetchMutation(fn, args, { token });
}

export async function a<
  Ref extends FunctionReference<"action", "public">,
>(
  fn: Ref,
  args: FunctionArgs<Ref>,
): Promise<FunctionReturnType<Ref>> {
  const token = await convexToken();
  if (!token) throw new ApiError(401, "Unauthorized");
  return fetchAction(fn, args, { token });
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : "Request failed";
  const lower = message.toLowerCase();
  const status =
    lower.includes("unauthorized") || lower === "not authenticated"
      ? 401
      : lower.includes("forbidden")
        ? 403
        : lower.includes("not found")
          ? 404
          : 400;
  return NextResponse.json({ error: message }, { status });
}

export function parseOptionalId<T extends TableNames>(
  value: string | null | undefined,
): Id<T> | undefined {
  if (!value) return undefined;
  return value as Id<T>;
}

export function parseDateMs(value: string | null | undefined): number | undefined {
  if (!value) return undefined;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? undefined : ms;
}

/** Convex optional args reject `null` — convert nullish to undefined. */
export function undef<T>(value: T | null | undefined): T | undefined {
  return value == null ? undefined : value;
}

/** Drop null values from a plain object so Convex optional validators accept it. */
export function stripNulls<T extends Record<string, unknown>>(obj: T): {
  [K in keyof T]?: Exclude<T[K], null>;
} {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null) out[k] = v;
  }
  return out as { [K in keyof T]?: Exclude<T[K], null> };
}

export function mapMeUser(user: NonNullable<Awaited<ReturnType<typeof q<typeof api.users.me>>>>) {
  return {
    id: user.id,
    userId: user.id,
    clerkId: user.id,
    email: user.email,
    name: user.name,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    tenantId: user.tenantId,
    department: user.department,
    callCenterScope: user.callCenterScope,
    assignedWarehouseIds: user.assignedWarehouseIds ?? [],
    assignedAreas: user.assignedAreas ?? [],
    assignedProjects: user.assignedProjectIds ?? [],
    assignedProjectIds: user.assignedProjectIds ?? [],
    agentProfile: user.agentProfile,
  };
}

export async function resolveOrderId(ref: string): Promise<Id<"orders">> {
  const trimmed = decodeURIComponent(ref).trim();
  const direct = await q(api.orders.get, { orderId: trimmed as Id<"orders"> });
  if (direct) return trimmed as Id<"orders">;

  const list = await q(api.orders.list, { limit: 500 });
  const found = list.orders.find(
    (o) => o.id === trimmed || o.orderNumber === trimmed,
  );
  if (!found) throw new ApiError(404, "Order not found");
  return found.id as Id<"orders">;
}
