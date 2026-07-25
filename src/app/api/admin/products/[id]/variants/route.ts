import { NextRequest, NextResponse } from "next/server";
import { api, handleApiError, m, q } from "@/lib/convex-server";
import type { Id } from "../../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const variants = await q(api.variants.listVariants, {
      productId: id as Id<"products">,
    });
    return NextResponse.json({ variants });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const result = await m(api.variants.createVariant, {
      productId: id as Id<"products">,
      name: body.name,
      sku: body.sku,
      priceInt: body.priceInt,
      stockQty: body.stockQty ?? 0,
      optionValues: body.optionValues,
      position: body.position,
    });
    const variants = await q(api.variants.listVariants, {
      productId: id as Id<"products">,
    });
    const variant = variants.find((v) => v.id === result.id);
    return NextResponse.json({ variant }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
