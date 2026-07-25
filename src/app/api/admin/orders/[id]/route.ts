import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  parseOptionalId,
  q,
  resolveOrderId,
} from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const orderId = await resolveOrderId(id);
    const order = await q(api.orders.get, { orderId });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const orderId = await resolveOrderId(id);
    const body = await request.json();

    const statusNotes: Record<string, string> = {
      ...(body.statusNotesPatch ?? {}),
    };
    if (body.country !== undefined) {
      statusNotes.country = body.country || "";
    }

    let callbackTime: number | null | undefined;
    if (body.callbackTime !== undefined) {
      callbackTime = body.callbackTime
        ? Date.parse(body.callbackTime)
        : null;
    }

    await m(api.orders.update, {
      orderId,
      notes: body.orderNotes ?? body.notes,
      callbackTime,
      statusNotes: Object.keys(statusNotes).length > 0 ? statusNotes : undefined,
      customer: body.customer,
      warehouseId: parseOptionalId<"warehouses">(body.warehouseId),
      deliveryFee:
        body.deliveryFee != null
          ? Math.round(Number(body.deliveryFee) * 100)
          : undefined,
    });

    const order = await q(api.orders.get, { orderId });
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
