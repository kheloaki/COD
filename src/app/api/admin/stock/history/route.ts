import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  parseOptionalId,
  q,
} from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const history = await q(api.stock.history, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      productId: parseOptionalId<"products">(sp.get("productId")),
      variantId: parseOptionalId<"productVariants">(sp.get("variantId")),
      warehouseId: parseOptionalId<"warehouses">(sp.get("warehouseId")),
      limit: parseInt(sp.get("limit") || "100", 10),
    });
    return NextResponse.json({ history });
  } catch (error) {
    return handleApiError(error);
  }
}
