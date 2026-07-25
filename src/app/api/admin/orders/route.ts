import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  parseDateMs,
  parseOptionalId,
  q,
  undef,
} from "@/lib/convex-server";
import type { Id } from "../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const page = parseInt(sp.get("page") || "1", 10);
    const limit = parseInt(sp.get("limit") || "20", 10);
    const status = sp.get("status")?.split(",")[0] as
      | "LEAD"
      | "CONFIRMED"
      | "SHIPPED"
      | "DELIVERED"
      | "REFUSED"
      | "RETURNED"
      | undefined;
    const department = undef(sp.get("department")) as
      | "call_center"
      | "delivery"
      | undefined;
    const view = undef(sp.get("view")) as "to_confirm" | "follow_up" | undefined;

    const data = await q(api.orders.list, {
      page,
      limit,
      status: status || undefined,
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      department,
      view,
      from: parseDateMs(sp.get("startDate")),
      to: parseDateMs(sp.get("endDate")),
    });

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    let tenantId = body.tenantId as Id<"tenants"> | undefined;

    if (!tenantId) {
      const me = await q(api.users.me, {});
      if (me?.tenantId) {
        tenantId = me.tenantId as Id<"tenants">;
      }
    }

    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });
    }

    const result = await m(api.orders.create, {
      tenantId,
      customer: body.customer,
      items: body.items,
      source: body.source,
      notes: body.notes,
      deliveryFee:
        body.deliveryFee != null
          ? Math.round(Number(body.deliveryFee) * 100)
          : undefined,
    });

    const order = await q(api.orders.get, { orderId: result.orderId });
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
