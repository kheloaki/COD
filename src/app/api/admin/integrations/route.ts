import { NextRequest, NextResponse } from "next/server";
import {
  a,
  api,
  handleApiError,
  m,
  parseOptionalId,
  q,
} from "@/lib/convex-server";
import type { Id } from "../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const tenantId = parseOptionalId<"tenants">(
      request.nextUrl.searchParams.get("tenantId"),
    );
    const data = await q(api.integrations.listForTenant, { tenantId });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const tenantId = body.tenantId as Id<"tenants"> | undefined;
    if (!tenantId) {
      return NextResponse.json({ error: "tenantId required" }, { status: 400 });
    }

    const provider = body.provider ?? "ozon_express";
    if (provider !== "ozon_express") {
      return NextResponse.json(
        { error: "Only ozon_express is supported for now" },
        { status: 400 },
      );
    }

    const integration = await m(api.integrations.upsertOzon, {
      tenantId,
      enabled: Boolean(body.enabled),
      customerId: body.customerId,
      apiKey: body.apiKey,
      defaultCityId: body.defaultCityId,
      cityMapJson: body.cityMapJson,
      storeName: body.storeName,
      storePhone: body.storePhone,
    });

    return NextResponse.json({ integration });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const tenantId =
      (body.tenantId as Id<"tenants"> | undefined) ||
      parseOptionalId<"tenants">(request.nextUrl.searchParams.get("tenantId"));
    if (!tenantId) {
      return NextResponse.json({ error: "tenantId required" }, { status: 400 });
    }
    await m(api.integrations.disconnectOzon, { tenantId });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (body.action === "test") {
      const tenantId = body.tenantId as Id<"tenants"> | undefined;
      if (!tenantId) {
        return NextResponse.json(
          { error: "tenantId required" },
          { status: 400 },
        );
      }
      const result = await a(api.ozon.testConnection, { tenantId });
      return NextResponse.json(result);
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
