import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  q,
  resolveOrderId,
} from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const orderId = await resolveOrderId(id);
    const body = await request.json();

    await m(api.orders.updateStatus, {
      orderId,
      status: body.status,
      notes: body.notes,
      statusNotes: body.statusNotes,
      warehouseId: body.warehouseId,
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
