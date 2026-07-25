import { NextRequest, NextResponse } from "next/server";
import { api, handleApiError, m, q } from "@/lib/convex-server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const tenants = await q(api.tenants.list, {});
    return NextResponse.json({
      tenants: tenants.map((t) => ({
        id: t.id,
        slug: t.slug,
        name: t.name,
        currency: t.currency,
        currencySymbol: t.currencySymbol,
        isActive: t.isActive,
        primaryDomain: null,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const slug =
      String(body.slug || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const result = await m(api.tenants.create, {
      name,
      slug,
      currency: body.currency || "MAD",
      currencySymbol: body.currencySymbol || "DH",
      contactCity: body.city || undefined,
      contactPhone: body.phone || undefined,
      description: body.description || undefined,
      withDefaults: body.withDefaults !== false,
    });

    return NextResponse.json({
      ok: true,
      tenant: { id: result.id, slug: result.slug },
      storeUrl: `/s/${result.slug}`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
