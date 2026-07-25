import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  parseOptionalId,
  q,
  undef,
} from "@/lib/convex-server";
import type { Id } from "../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const media = await q(api.media.list, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      productId: parseOptionalId<"products">(sp.get("productId")),
      variantId: parseOptionalId<"productVariants">(sp.get("variantId")),
    });
    return NextResponse.json({ media });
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
    if (!body.url || typeof body.url !== "string") {
      return NextResponse.json({ error: "url is required" }, { status: 400 });
    }

    const result = await m(api.media.create, {
      tenantId,
      url: body.url,
      filename: undef(body.filename),
      mimeType: undef(body.mimeType),
      fileSize: undef(body.fileSize),
      width: undef(body.width),
      height: undef(body.height),
      alt: undef(body.alt),
      type: undef(body.type),
      position: undef(body.position),
      productId: parseOptionalId<"products">(body.productId),
      variantId: parseOptionalId<"productVariants">(body.variantId),
    });

    const media = await q(api.media.get, { mediaId: result.id });
    return NextResponse.json({ media }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
