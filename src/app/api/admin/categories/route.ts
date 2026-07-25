import { NextRequest, NextResponse } from "next/server";
import {
  api,
  ApiError,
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
    const categories = await q(api.categories.list, { tenantId });
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tenantId = body.tenantId as Id<"tenants"> | undefined;
    if (!tenantId) {
      return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });
    }

    const result = await m(api.categories.create, {
      tenantId,
      name: body.name,
      slug: body.slug,
      description: body.description,
      imageUrl: body.imageUrl,
      position: body.position,
    });

    const categories = await q(api.categories.list, { tenantId });
    const category = categories.find((c) => c.id === result.id);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const categoryId = body.id as Id<"productCategories"> | undefined;
    if (!categoryId) {
      return NextResponse.json({ error: "Category ID required" }, { status: 400 });
    }

    const { id: _id, ...rest } = body;
    await m(api.categories.update, { categoryId, ...rest });

    const category = await q(api.categories.get, { categoryId });
    if (!category) throw new ApiError(404, "Category not found");
    return NextResponse.json({ category });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Category ID required" }, { status: 400 });
    }

    await m(api.categories.remove, {
      categoryId: id as Id<"productCategories">,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
