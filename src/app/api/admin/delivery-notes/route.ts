import { NextRequest, NextResponse } from "next/server";
import {
  a,
  api,
  handleApiError,
  parseOptionalId,
  q,
} from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const tenantId = parseOptionalId<"tenants">(
      request.nextUrl.searchParams.get("tenantId"),
    );
    const data = await q(api.deliveryNotes.list, {
      tenantId,
      limit: 50,
    });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const orderIds = Array.isArray(body.orderIds)
      ? body.orderIds.filter((id: unknown) => typeof id === "string")
      : [];

    if (orderIds.length > 0) {
      const result = await a(api.deliveryNotes.createFromOrders, {
        orderIds,
        createMissingParcels: Boolean(body.createMissingParcels),
      });
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    const tenantId = parseOptionalId<"tenants">(body.tenantId);
    const trackingNumbers = Array.isArray(body.trackingNumbers)
      ? body.trackingNumbers.filter((t: unknown) => typeof t === "string")
      : [];

    if (!tenantId) {
      return NextResponse.json(
        { error: "tenantId or orderIds required" },
        { status: 400 },
      );
    }
    if (trackingNumbers.length === 0) {
      return NextResponse.json(
        { error: "trackingNumbers required" },
        { status: 400 },
      );
    }

    const result = await a(api.deliveryNotes.createFromTrackings, {
      tenantId,
      trackingNumbers,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
