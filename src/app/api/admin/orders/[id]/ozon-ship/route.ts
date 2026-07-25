import { NextRequest, NextResponse } from "next/server";
import { a, api, handleApiError, resolveOrderId } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const orderId = await resolveOrderId(id);
    const body = await request.json().catch(() => ({}));
    const result = await a(api.ozon.createParcel, {
      orderId,
      cityId: typeof body.cityId === "string" ? body.cityId : undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
