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
    const grainRaw = sp.get("grain");
    const grain =
      grainRaw === "week" || grainRaw === "month" || grainRaw === "day"
        ? grainRaw
        : "day";

    const data = await q(api.dashboard.analytics, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      startDate: parseDateMs(sp.get("startDate")),
      endDate: parseDateMs(sp.get("endDate")),
      grain,
    });

    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
