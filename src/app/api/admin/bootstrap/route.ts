import { NextResponse } from "next/server";
import { api, handleApiError, m } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

/** Restore / claim SUPER_ADMIN when the signed-in user has no CRM role. */
export async function POST() {
  try {
    const result = await m(api.users.bootstrapSuperAdmin, {});
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
