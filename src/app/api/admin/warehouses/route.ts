import { NextRequest, NextResponse } from "next/server";
import {
  api,
  ApiError,
  handleApiError,
  m,
  parseOptionalId,
  q,
} from "@/lib/convex-server";
import type { Id } from "../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const warehouses = await q(api.warehouses.list, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      activeOnly: sp.get("includeInactive") === "true" ? false : undefined,
    });
    return NextResponse.json({ warehouses });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tenantId = body.tenantId as Id<"tenants"> | undefined;
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });
    }

    const result = await m(api.warehouses.create, {
      tenantId,
      name: body.name,
      country: body.country,
      city: body.city,
      address: body.address,
      isActive: body.isActive,
    });

    const warehouses = await q(api.warehouses.list, { tenantId });
    const warehouse = warehouses.find((w) => w.id === result.id);
    return NextResponse.json({ warehouse }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const warehouseId = body.id as Id<"warehouses"> | undefined;
    if (!warehouseId) {
      return NextResponse.json({ error: "Warehouse ID required" }, { status: 400 });
    }

    const { id: _id, ...rest } = body;
    await m(api.warehouses.update, { warehouseId, ...rest });

    const warehouse = await q(api.warehouses.get, { warehouseId });
    if (!warehouse) throw new ApiError(404, "Warehouse not found");
    return NextResponse.json({ warehouse });
  } catch (error) {
    return handleApiError(error);
  }
}
