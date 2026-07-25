import { NextRequest, NextResponse } from "next/server";
import {
  api,
  ApiError,
  handleApiError,
  m,
  parseOptionalId,
  q,
  undef,
} from "@/lib/convex-server";
import type { Id } from "../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

function parseProductStatus(
  value: string | null | undefined,
): "DRAFT" | "ACTIVE" | "ARCHIVED" | undefined {
  if (value === "DRAFT" || value === "ACTIVE" || value === "ARCHIVED") {
    return value;
  }
  return undefined;
}

function parseStockStatus(
  value: string | null | undefined,
): "in_stock" | "out_of_stock" | "low_stock" | undefined {
  if (
    value === "in_stock" ||
    value === "out_of_stock" ||
    value === "low_stock"
  ) {
    return value;
  }
  return undefined;
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const data = await q(api.stock.list, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      search: undef(sp.get("search")),
      status: parseProductStatus(sp.get("status")),
      stockStatus: parseStockStatus(sp.get("stockStatus")),
      warehouseId: parseOptionalId<"warehouses">(sp.get("warehouseId")),
      hasVariants:
        sp.get("hasVariants") === "yes"
          ? true
          : sp.get("hasVariants") === "no"
            ? false
            : undefined,
      page: parseInt(sp.get("page") || "1", 10),
      limit: parseInt(sp.get("limit") || "50", 10),
    });

    return NextResponse.json({ products: data.items, pagination: data.pagination });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const productId = body.productId as Id<"products"> | undefined;
    if (!productId) {
      return NextResponse.json({ error: "productId required" }, { status: 400 });
    }

    await m(api.stock.adjustProduct, {
      productId,
      quantity: body.quantity,
      warehouseId: parseOptionalId<"warehouses">(body.warehouseId),
      notes: body.notes,
    });

    const product = await q(api.products.get, { productId });
    if (!product) throw new ApiError(404, "Product not found");
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}
