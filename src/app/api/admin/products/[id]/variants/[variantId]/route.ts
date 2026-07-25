import { NextRequest, NextResponse } from "next/server";
import { api, handleApiError, m, q, undef } from "@/lib/convex-server";
import type { Id } from "../../../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; variantId: string }> },
) {
  try {
    const { id, variantId } = await params;
    const body = await request.json();
    const mediaIds = Array.isArray(body.mediaIds)
      ? (body.mediaIds as string[]).map((mid) => mid as Id<"media">)
      : undefined;
    await m(api.variants.updateVariant, {
      variantId: variantId as Id<"productVariants">,
      name: undef(body.name),
      sku: undef(body.sku),
      priceInt: undef(body.priceInt),
      stockQty: undef(body.stockQty),
      optionValues: undef(body.optionValues),
      position: undef(body.position),
      mediaIds,
    });
    const variants = await q(api.variants.listVariants, {
      productId: id as Id<"products">,
    });
    const variant = variants.find((v) => v.id === variantId);
    return NextResponse.json({ variant });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; variantId: string }> },
) {
  try {
    const { variantId } = await params;
    await m(api.variants.deleteVariant, {
      variantId: variantId as Id<"productVariants">,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
