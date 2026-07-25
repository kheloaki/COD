import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  parseOptionalId,
  q,
} from "@/lib/convex-server";
import type { Id } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const variantId = body.variantId as Id<"productVariants"> | undefined;
    if (!variantId) {
      return NextResponse.json({ error: "variantId required" }, { status: 400 });
    }

    await m(api.stock.adjustVariant, {
      variantId,
      quantity: body.quantity,
      warehouseId: parseOptionalId<"warehouses">(body.warehouseId),
      notes: body.notes,
    });

    const variant = await q(api.variants.listVariants, {
      productId: body.productId as Id<"products">,
    }).catch(() => null);

    const updated = variant?.find((v) => v.id === variantId);
    if (!updated) {
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ variant: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
