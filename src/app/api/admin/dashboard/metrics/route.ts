import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  parseDateMs,
  parseOptionalId,
  q,
} from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const data = await q(api.dashboard.metrics, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      startDate: parseDateMs(sp.get("startDate")),
      endDate: parseDateMs(sp.get("endDate")),
    });

    return NextResponse.json({
      ...data,
      metrics: {
        ...data.metrics,
        totalSales: data.metrics.totalSales / 100,
        averageOrderValue: data.metrics.averageOrderValue / 100,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
