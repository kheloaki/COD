import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  q,
  resolveOrderId,
} from "@/lib/convex-server";
import type { Id } from "../../../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const { id, itemId } = await params;
    const orderId = await resolveOrderId(id);
    const body = await request.json();

    await m(api.orders.updateItem, {
      itemId: itemId as Id<"orderItems">,
      quantity: body.quantity,
      priceInt: body.priceInt,
      notes: body.notes,
    });

    const order = await q(api.orders.get, { orderId });
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const { id, itemId } = await params;
    const orderId = await resolveOrderId(id);

    await m(api.orders.removeItem, {
      itemId: itemId as Id<"orderItems">,
    });

    const order = await q(api.orders.get, { orderId });
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
