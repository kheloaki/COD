import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  parseOptionalId,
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

    await m(api.orders.addItem, {
      orderId,
      productId: body.productId as Id<"products">,
      variantId: parseOptionalId<"productVariants">(body.variantId),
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
