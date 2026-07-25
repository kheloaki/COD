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
    const staff = await q(api.users.listStaff, { tenantId });
    const agents = staff
      .filter((u) => u.department === "CALL_CENTER")
      .map((u) => ({
        userId: u.id,
        clerkId: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
      }))
      .sort((a, b) =>
        `${a.firstName ?? ""} ${a.lastName ?? ""}`.localeCompare(
          `${b.firstName ?? ""} ${b.lastName ?? ""}`,
        ),
      );

    return NextResponse.json({ agents });
  } catch (error) {
    return handleApiError(error);
  }
}
