import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  parseOptionalId,
  q,
  undef,
} from "@/lib/convex-server";
import type { Id } from "../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const media = await q(api.media.get, {
      mediaId: id as Id<"media">,
    });
    if (!media) {
      return NextResponse.json({ error: "Media not found" }, { status: 404 });
    }
    return NextResponse.json({ media });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();

    let variantId: Id<"productVariants"> | null | undefined = undefined;
    if ("variantId" in body) {
      variantId =
        body.variantId === null || body.variantId === ""
          ? null
          : (body.variantId as Id<"productVariants">);
    }

    await m(api.media.update, {
      mediaId: id as Id<"media">,
      url: undef(body.url),
      filename: undef(body.filename),
      mimeType: undef(body.mimeType),
      fileSize: undef(body.fileSize),
      width: undef(body.width),
      height: undef(body.height),
      alt: undef(body.alt),
      type: undef(body.type),
      position: undef(body.position),
      productId: parseOptionalId<"products">(body.productId),
      variantId,
    });

    const media = await q(api.media.get, { mediaId: id as Id<"media"> });
    return NextResponse.json({ media });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    await m(api.media.remove, { mediaId: id as Id<"media"> });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
