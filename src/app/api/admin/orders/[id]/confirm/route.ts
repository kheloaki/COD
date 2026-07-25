import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  q,
  resolveOrderId,
} from "@/lib/convex-server";
import type { Id } from "../../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const orderId = await resolveOrderId(id);
    const body = await request.json();

    const warehouseId = body.warehouseId as Id<"warehouses">;
    if (!warehouseId) {
      return NextResponse.json({ error: "warehouseId required" }, { status: 400 });
    }

    await m(api.orders.confirm, {
      orderId,
      warehouseId,
      customer: body.customer,
      notes: body.notes,
      statusNotes: body.statusNotes,
      callbackTime: body.callbackTime
        ? Date.parse(body.callbackTime)
        : undefined,
    });

    const order = await q(api.orders.get, { orderId });
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
