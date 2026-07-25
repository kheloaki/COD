import { NextRequest, NextResponse } from "next/server";
import { a, api, handleApiError, resolveOrderId } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const orderId = await resolveOrderId(id);
    const result = await a(api.ozon.syncStatus, { orderId });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
