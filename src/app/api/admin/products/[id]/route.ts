import { NextRequest, NextResponse } from "next/server";
import { api, handleApiError, q } from "@/lib/convex-server";
import type { Id } from "../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const product = await q(api.products.get, {
      productId: id as Id<"products">,
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({
      product: {
        ...product,
        images: product.media?.map((m: { url?: string }) => m.url).filter(Boolean) ?? [],
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
