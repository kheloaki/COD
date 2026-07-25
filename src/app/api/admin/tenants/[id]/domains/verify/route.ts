import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json({
    verified: false,
    message: "Domain verification is not available in this deployment",
  });
}
