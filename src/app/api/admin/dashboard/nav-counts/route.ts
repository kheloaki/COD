import { NextRequest, NextResponse } from "next/server";
import {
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
    const data = await q(api.dashboard.navCounts, { tenantId });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
