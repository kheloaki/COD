import { NextResponse } from "next/server";
import { api, handleApiError, mapMeUser, q } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await q(api.users.me, {});
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ user: mapMeUser(user) });
  } catch (error) {
    return handleApiError(error);
  }
}
