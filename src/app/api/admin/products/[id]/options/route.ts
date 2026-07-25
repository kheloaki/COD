import { NextRequest, NextResponse } from "next/server";
import { api, handleApiError, m, q, undef } from "@/lib/convex-server";
import type { Id } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const options = await q(api.variants.listOptions, {
      productId: id as Id<"products">,
    });
    return NextResponse.json({ options });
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
    const result = await m(api.variants.createOption, {
      productId: id as Id<"products">,
      name: body.name,
      type: undef(body.type),
      values: body.values ?? [],
      position: undef(body.position),
    });
    return NextResponse.json({ option: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
