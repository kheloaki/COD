import { NextRequest, NextResponse } from "next/server";
import {
  api,
  handleApiError,
  m,
  parseOptionalId,
  q,
  undef,
} from "@/lib/convex-server";
import type { Id } from "../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const data = await q(api.cities.list, {
      tenantId: parseOptionalId<"tenants">(sp.get("tenantId")),
      activeOnly: sp.get("activeOnly") === "1",
    });
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tenantId = body.tenantId as Id<"tenants"> | undefined;
    if (!tenantId) {
      return NextResponse.json({ error: "tenantId required" }, { status: 400 });
    }

    if (body.action === "seed") {
      const result = await m(api.cities.seedMoroccoDefaults, { tenantId });
      return NextResponse.json(result);
    }

    const city = await m(api.cities.create, {
      tenantId,
      name: body.name,
      ozonExpressCityId: undef(body.ozonExpressCityId),
      deliveryFee: undef(body.deliveryFee),
    });
    return NextResponse.json({ city }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const cityId = body.cityId as Id<"deliveryCities"> | undefined;
    if (!cityId) {
      return NextResponse.json({ error: "cityId required" }, { status: 400 });
    }

    const city = await m(api.cities.update, {
      cityId,
      name: undef(body.name),
      ozonExpressCityId:
        body.ozonExpressCityId === null
          ? null
          : undef(body.ozonExpressCityId),
      deliveryFee:
        body.deliveryFee === null ? null : undef(body.deliveryFee),
      isActive: undef(body.isActive),
    });
    return NextResponse.json({ city });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const cityId =
      (body.cityId as Id<"deliveryCities"> | undefined) ||
      parseOptionalId<"deliveryCities">(
        request.nextUrl.searchParams.get("cityId"),
      );
    if (!cityId) {
      return NextResponse.json({ error: "cityId required" }, { status: 400 });
    }
    await m(api.cities.remove, { cityId });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
