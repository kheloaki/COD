import { NextRequest, NextResponse } from "next/server";
import { api, handleApiError, m, q } from "@/lib/convex-server";
import type { Id } from "../../../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const result = await m(api.variants.generateVariants, {
      productId: id as Id<"products">,
    });
    const variants = await q(api.variants.listVariants, {
      productId: id as Id<"products">,
    });
    return NextResponse.json({ ...result, variants });
  } catch (error) {
    return handleApiError(error);
  }
}
