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

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const data = await q(api.products.list, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      page: parseInt(sp.get("page") || "1", 10),
      limit: Math.min(parseInt(sp.get("limit") || "20", 10), 100),
      search: undef(sp.get("search")),
      status: parseProductStatus(sp.get("status")),
    });

    const products = data.products.map((product) => ({
      ...product,
      images:
        product.media?.map((m: { url?: string }) => m.url).filter(Boolean) ??
        [],
    }));

    return NextResponse.json({
      products,
      pagination: data.pagination,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tenantId = body.tenantId as Id<"tenants"> | undefined;
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });
    }

    const result = await m(api.products.create, {
      tenantId,
      title: body.title,
      slug: body.slug,
      description: undef(body.description),
      priceInt: body.priceInt,
      minPriceInt: undef(body.minPriceInt),
      compareAtPrice: undef(body.compareAtPrice),
      stockQty: undef(body.stockQty),
      status: parseProductStatus(body.status),
      imageUrl: undef(body.imageUrl),
      categoryId: parseOptionalId<"productCategories">(body.categoryId),
      material: undef(body.material),
      origin: undef(body.origin),
      subtitle: undef(body.subtitle),
      productKind: undef(body.productKind),
      specs: undef(body.specs),
      details: undef(body.details),
    });

    const product = await q(api.products.get, {
      productId: result.id,
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const productId = body.id as Id<"products"> | undefined;
    if (!productId) {
      return NextResponse.json({ error: "Product ID required" }, { status: 400 });
    }

    await m(api.products.update, {
      productId,
      title: undef(body.title),
      slug: undef(body.slug),
      description: undef(body.description),
      priceInt: undef(body.priceInt),
      minPriceInt: undef(body.minPriceInt),
      compareAtPrice: undef(body.compareAtPrice),
      stockQty: undef(body.stockQty),
      status: parseProductStatus(body.status),
      imageUrl: undef(body.imageUrl),
      categoryId: parseOptionalId<"productCategories">(body.categoryId),
      material: undef(body.material),
      origin: undef(body.origin),
      subtitle: undef(body.subtitle),
      productKind: undef(body.productKind),
      specs: undef(body.specs),
      details: undef(body.details),
    });

    const product = await q(api.products.get, { productId });
    if (!product) throw new ApiError(404, "Product not found");
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}
