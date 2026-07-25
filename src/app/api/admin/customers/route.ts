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
    const sp = request.nextUrl.searchParams;
    const data = await q(api.customers.list, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      page: parseInt(sp.get("page") || "1", 10),
      limit: parseInt(sp.get("limit") || "100", 10),
    });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
