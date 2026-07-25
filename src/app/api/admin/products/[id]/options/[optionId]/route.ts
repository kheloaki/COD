import { NextRequest, NextResponse } from "next/server";
import { api, handleApiError, m, undef } from "@/lib/convex-server";
import type { Id } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; optionId: string }> },
) {
  try {
    const { optionId } = await params;
    const body = await request.json();
    await m(api.variants.updateOption, {
      optionId: optionId as Id<"productOptions">,
      name: undef(body.name),
      type: undef(body.type),
      values: undef(body.values),
      position: undef(body.position),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; optionId: string }> },
) {
  try {
    const { optionId } = await params;
    await m(api.variants.deleteOption, {
      optionId: optionId as Id<"productOptions">,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
