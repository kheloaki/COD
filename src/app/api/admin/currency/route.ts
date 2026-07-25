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
    const data = await q(api.currency.get, { tenantId });
    if (!data) {
      // Signed in but no CRM role, or tenant missing — not the same as missing auth token.
      const me = await q(api.users.me, {}).catch(() => null);
      if (me && !me.role) {
        return NextResponse.json(
          {
            error:
              "No CRM role assigned. Open admin and click Restore admin access, or POST /api/admin/bootstrap.",
          },
          { status: 403 },
        );
      }
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
