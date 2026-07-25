import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ domains: [] });
}

export async function POST() {
  return NextResponse.json(
    { error: "Custom domains are not configured in this deployment" },
    { status: 501 },
  );
}

export async function DELETE() {
  return NextResponse.json({ success: true });
}
