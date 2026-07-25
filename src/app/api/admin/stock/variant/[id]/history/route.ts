import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  parseOptionalId,
  q,
} from "@/lib/convex-server";
import type { Id } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const sp = request.nextUrl.searchParams;
    const history = await q(api.stock.history, {
      variantId: id as Id<"productVariants">,
      warehouseId: parseOptionalId<"warehouses">(sp.get("warehouseId")),
      limit: parseInt(sp.get("limit") || "100", 10),
    });
    return NextResponse.json({ history });
  } catch (error) {
    return handleApiError(error);
  }
}
