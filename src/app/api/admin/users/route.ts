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

function mapStaffUser(user: Awaited<ReturnType<typeof q<typeof api.users.listStaff>>>[number]) {
  return {
    ...user,
    clerkId: user.id,
    userId: user.id,
    assignedProjects: user.assignedProjectIds ?? [],
    callCenterAgentProfile: user.agentProfile
      ? {
          ...user.agentProfile,
          workStartDate: user.agentProfile.workStartDate
            ? new Date(user.agentProfile.workStartDate).toISOString()
            : null,
        }
      : null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const tenantId = parseOptionalId<"tenants">(
      request.nextUrl.searchParams.get("tenantId"),
    );
    const staff = await q(api.users.listStaff, { tenantId });
    return NextResponse.json({ users: staff.map(mapStaffUser) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const userId = (body.userId || body.clerkId || body.id) as
      | Id<"users">
      | undefined;
    if (!userId) {
      return NextResponse.json({ error: "User ID required" }, { status: 400 });
    }

    const agentProfile =
      body.couldProcess !== undefined ||
      body.workStartDate !== undefined ||
      body.profitConfirmed !== undefined ||
      body.profitUpSell !== undefined ||
      body.profitDownSell !== undefined ||
      body.profitCrossSell !== undefined ||
      body.profitDelivery !== undefined ||
      body.monthlySalary !== undefined
        ? {
            couldProcess: body.couldProcess,
            workStartDate: body.workStartDate
              ? Date.parse(body.workStartDate)
              : undefined,
            profitConfirmed: body.profitConfirmed,
            profitUpSell: body.profitUpSell,
            profitDownSell: body.profitDownSell,
            profitCrossSell: body.profitCrossSell,
            profitDelivery: body.profitDelivery,
            monthlySalary: body.monthlySalary,
          }
        : undefined;

    await m(api.users.updateStaff, {
      userId,
      firstName: body.firstName,
      lastName: body.lastName,
      role: body.role,
      tenantId:
        body.tenantId === null
          ? undefined
          : parseOptionalId<"tenants">(body.tenantId),
      department: body.department ?? undefined,
      callCenterScope: body.callCenterScope ?? undefined,
      assignedWarehouseIds: body.assignedWarehouseIds?.map(
        (id: string) => id as Id<"warehouses">,
      ),
      assignedAreas: body.assignedAreas,
      assignedProjectIds: (body.assignedProjects ?? body.assignedProjectIds)?.map(
        (id: string) => id as Id<"tenants">,
      ),
      agentProfile,
    });

    const staff = await q(api.users.listStaff, {});
    const user = staff.find((u) => u.id === userId);
    if (!user) throw new ApiError(404, "User not found");
    return NextResponse.json({ user: mapStaffUser(user) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST() {
  return NextResponse.json(
    {
      error:
        "User creation is not available via API. Ask the user to sign up, then assign their role here.",
    },
    { status: 400 },
  );
}
