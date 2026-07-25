import { NextRequest, NextResponse } from "next/server";
import {
  api,
  ApiError,
  handleApiError,
  m,
  q,
} from "@/lib/convex-server";
import type { Id } from "../../../../../../convex/_generated/dataModel";

export const dynamic = "force-dynamic";

function mapTenant(tenant: NonNullable<Awaited<ReturnType<typeof q<typeof api.tenants.get>>>>) {
  return {
    ...tenant,
    primaryDomain: null,
    domains: [] as Array<{
      domain: string;
      isPrimary: boolean;
      verifiedAt: string | null;
    }>,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const tenant = await q(api.tenants.get, {
      tenantId: id as Id<"tenants">,
    });
    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }
    return NextResponse.json({ tenant: mapTenant(tenant) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();

    await m(api.tenants.update, {
      tenantId: id as Id<"tenants">,
      name: body.name,
      slug: body.slug,
      description: body.description,
      currency: body.currency,
      currencySymbol: body.currencySymbol,
      currencyPosition: body.currencyPosition,
      locale: body.locale,
      contactEmail: body.contactEmail,
      contactPhone: body.contactPhone,
      contactAddress: body.contactAddress,
      contactCity: body.contactCity,
      contactCountry: body.contactCountry,
      storeCategory: body.storeCategory,
      confirmationFeePerDelivered: body.confirmationFeePerDelivered,
      freeShippingThreshold: body.freeShippingThreshold,
      defaultShippingFee: body.defaultShippingFee,
      taxRate: body.taxRate,
      taxIncluded: body.taxIncluded,
      minimumOrderAmount: body.minimumOrderAmount,
      logoUrl: body.logoUrl,
      faviconUrl: body.faviconUrl,
      brandColors: body.brandColors,
      socialMedia: body.socialMedia,
      emailNotifications: body.emailNotifications,
      pixels: body.pixels,
      paymentMethods: body.paymentMethods,
      storeHours: body.storeHours,
      isActive: body.isActive,
    });

    const tenant = await q(api.tenants.get, { tenantId: id as Id<"tenants"> });
    if (!tenant) throw new ApiError(404, "Tenant not found");
    return NextResponse.json({ tenant: mapTenant(tenant) });
  } catch (error) {
    return handleApiError(error);
  }
}
