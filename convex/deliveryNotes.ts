import { v } from "convex/values";
import { action, internalMutation, query } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import {
  getAdminUser,
  resolveTenantFilter,
} from "./lib/permissions";
import {
  extractDeliveryNoteRef,
  ozonBaseUrl,
  ozonDeepFindErrorMessage,
  pdfUrlsForDeliveryNoteRef,
} from "./lib/ozon";
import { isoTime, withId } from "./lib/serialize";

type ParcelRow = {
  orderId: string;
  orderNumber: string;
  trackingNumber: string;
};

function buildMultipart(fields: Record<string, string>): {
  body: string;
  contentType: string;
} {
  const boundary = `----CODCRM${Date.now()}`;
  const parts: string[] = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(
      `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
    );
  }
  parts.push(`--${boundary}--\r\n`);
  return {
    body: parts.join(""),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

async function ozonPost(
  customerId: string,
  apiKey: string,
  endpoint: string,
  fields: Record<string, string> = {},
): Promise<{ ok: boolean; status: number; json: unknown; text: string; errorMessage?: string }> {
  const { body, contentType } = buildMultipart(fields);
  const url = `${ozonBaseUrl(customerId, apiKey)}/${endpoint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": contentType, Accept: "application/json" },
      body,
      signal: controller.signal,
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        json,
        text,
        errorMessage: text.slice(0, 400) || `HTTP ${res.status}`,
      };
    }
    const ozonErr = ozonDeepFindErrorMessage(json);
    if (ozonErr) {
      return { ok: false, status: res.status, json, text, errorMessage: ozonErr };
    }
    return { ok: true, status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

export const list = query({
  args: {
    tenantId: v.optional(v.id("tenants")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return { notes: [] };

    const tenants = await resolveTenantFilter(ctx, me, args.tenantId);
    const limit = args.limit ?? 50;

    let rows;
    if (tenants === "all") {
      rows = await ctx.db.query("ozonDeliveryNotes").order("desc").take(limit);
    } else {
      const batches = await Promise.all(
        tenants.map((tenantId) =>
          ctx.db
            .query("ozonDeliveryNotes")
            .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
            .order("desc")
            .take(limit),
        ),
      );
      rows = batches
        .flat()
        .sort((a, b) => b._creationTime - a._creationTime)
        .slice(0, limit);
    }

    return {
      notes: rows.map((n) => {
        let parcels: ParcelRow[] = [];
        try {
          parcels = JSON.parse(n.parcelsJson) as ParcelRow[];
        } catch {
          parcels = [];
        }
        return {
          ...withId(n),
          createdAt: isoTime(n._creationTime),
          parcels,
        };
      }),
    };
  },
});

export const record = internalMutation({
  args: {
    tenantId: v.id("tenants"),
    ref: v.string(),
    pdfStandard: v.string(),
    pdfTicketsA4: v.string(),
    pdfTickets10cm: v.string(),
    parcelsJson: v.string(),
    parcelCount: v.number(),
    createdByUserId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("ozonDeliveryNotes", {
      tenantId: args.tenantId,
      ref: args.ref,
      pdfStandard: args.pdfStandard,
      pdfTicketsA4: args.pdfTicketsA4,
      pdfTickets10cm: args.pdfTickets10cm,
      parcelsJson: args.parcelsJson,
      parcelCount: args.parcelCount,
      createdByUserId: args.createdByUserId,
    });
    return id;
  },
});

/**
 * Create Ozon Bon de livraison (BL) from selected orders that already have tracking,
 * optionally creating missing colis first.
 */
export const createFromOrders = action({
  args: {
    orderIds: v.array(v.id("orders")),
    createMissingParcels: v.optional(v.boolean()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    ok: boolean;
    error?: string;
    noteId?: Id<"ozonDeliveryNotes">;
    ref?: string;
    pdfStandard?: string;
    pdfTicketsA4?: string;
    pdfTickets10cm?: string;
    parcelCount?: number;
    steps: Array<{
      orderId: string;
      orderNumber?: string;
      ok: boolean;
      error?: string;
      tracking?: string;
    }>;
  }> => {
    const me = await ctx.runQuery(api.users.me, {});
    if (!me?.role) throw new Error("Unauthorized");
    if (me.role === "AGENT" && me.department !== "DELIVERY") {
      throw new Error("Forbidden");
    }

    const uniqueIds = [...new Set(args.orderIds)];
    if (uniqueIds.length === 0) {
      throw new Error("Select at least one order");
    }

    const steps: Array<{
      orderId: string;
      orderNumber?: string;
      ok: boolean;
      error?: string;
      tracking?: string;
    }> = [];

    let tenantId: Id<"tenants"> | null = null;

    for (const orderId of uniqueIds) {
      let order = await ctx.runQuery(api.orders.get, { orderId });
      if (!order) {
        steps.push({ orderId, ok: false, error: "Order not found" });
        continue;
      }

      const access =
        me.role === "SUPER_ADMIN" ||
        me.tenantId === order.tenantId ||
        (me.assignedProjectIds ?? []).includes(order.tenantId);
      if (!access) {
        steps.push({
          orderId,
          orderNumber: order.orderNumber,
          ok: false,
          error: "Forbidden",
        });
        continue;
      }

      if (!tenantId) tenantId = order.tenantId as Id<"tenants">;
      if (order.tenantId !== tenantId) {
        steps.push({
          orderId,
          orderNumber: order.orderNumber,
          ok: false,
          error: "All orders must belong to the same store",
        });
        continue;
      }

      let tracking = order.deliveryTrackingId?.trim() || null;

      if (!tracking && args.createMissingParcels) {
        try {
          const created = await ctx.runAction(api.ozon.createParcel, { orderId });
          tracking = created.trackingId?.trim() || null;
          order = (await ctx.runQuery(api.orders.get, { orderId })) ?? order;
        } catch (e) {
          steps.push({
            orderId,
            orderNumber: order.orderNumber,
            ok: false,
            error: e instanceof Error ? e.message : "Failed to create colis",
          });
          continue;
        }
      }

      if (!tracking) {
        steps.push({
          orderId,
          orderNumber: order.orderNumber,
          ok: false,
          error: "No Ozon tracking — create colis first (tab Colis)",
        });
        continue;
      }

      steps.push({
        orderId,
        orderNumber: order.orderNumber,
        ok: true,
        tracking,
      });
    }

    const okSteps = steps.filter((s) => s.ok && s.tracking);
    if (okSteps.length === 0) {
      return {
        ok: false,
        error: "No valid orders with Ozon tracking",
        steps,
      };
    }
    if (!tenantId) {
      throw new Error("Tenant required");
    }

    const integration = await ctx.runQuery(internal.ozon.getIntegrationSecrets, {
      tenantId,
    });
    if (
      !integration?.enabled ||
      !integration.customerId ||
      !integration.apiKey
    ) {
      throw new Error(
        "Ozon Express is not connected for this store. Open Integrations and save credentials.",
      );
    }

    const trackings = okSteps.map((s) => s.tracking!);

    const r1 = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "add-delivery-note",
    );
    if (!r1.ok) {
      throw new Error(r1.errorMessage || "Create BL failed");
    }
    const ref = extractDeliveryNoteRef(r1.json);
    if (!ref) {
      throw new Error("Could not read BL reference from Ozon response");
    }

    const addFields: Record<string, string> = { Ref: ref };
    trackings.forEach((code, i) => {
      addFields[`Codes[${i}]`] = code;
    });
    const r2 = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "add-parcel-to-delivery-note",
      addFields,
    );
    if (!r2.ok) {
      throw new Error(r2.errorMessage || "Add parcels to BL failed");
    }

    const r3 = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "save-delivery-note",
      { Ref: ref },
    );
    if (!r3.ok) {
      throw new Error(r3.errorMessage || "Save BL failed");
    }

    const pdfs = pdfUrlsForDeliveryNoteRef(ref);
    const parcels: ParcelRow[] = okSteps.map((s) => ({
      orderId: s.orderId,
      orderNumber: s.orderNumber || "",
      trackingNumber: s.tracking!,
    }));

    const noteId: Id<"ozonDeliveryNotes"> = await ctx.runMutation(
      internal.deliveryNotes.record,
      {
        tenantId,
        ref,
        ...pdfs,
        parcelsJson: JSON.stringify(parcels),
        parcelCount: parcels.length,
        createdByUserId: me.id as Id<"users">,
      },
    );

    return {
      ok: true,
      noteId,
      ref,
      ...pdfs,
      parcelCount: parcels.length,
      steps,
    };
  },
});

/** Manual BL from tracking numbers only (still saved to history). */
export const createFromTrackings = action({
  args: {
    tenantId: v.id("tenants"),
    trackingNumbers: v.array(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    ok: true;
    noteId: Id<"ozonDeliveryNotes">;
    ref: string;
    pdfStandard: string;
    pdfTicketsA4: string;
    pdfTickets10cm: string;
    parcelCount: number;
  }> => {
    const me = await ctx.runQuery(api.users.me, {});
    if (!me?.role) throw new Error("Unauthorized");
    if (me.role === "AGENT" && me.department !== "DELIVERY") {
      throw new Error("Forbidden");
    }

    const access =
      me.role === "SUPER_ADMIN" ||
      me.tenantId === args.tenantId ||
      (me.assignedProjectIds ?? []).includes(args.tenantId);
    if (!access) throw new Error("Forbidden");

    const codes = [
      ...new Set(args.trackingNumbers.map((t) => t.trim()).filter(Boolean)),
    ];
    if (codes.length === 0) {
      throw new Error("At least one tracking number is required");
    }

    const integration = await ctx.runQuery(internal.ozon.getIntegrationSecrets, {
      tenantId: args.tenantId,
    });
    if (
      !integration?.enabled ||
      !integration.customerId ||
      !integration.apiKey
    ) {
      throw new Error("Ozon Express is not connected for this store.");
    }

    const r1 = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "add-delivery-note",
    );
    if (!r1.ok) throw new Error(r1.errorMessage || "Create BL failed");
    const ref = extractDeliveryNoteRef(r1.json);
    if (!ref) throw new Error("Could not read BL reference from Ozon");

    const addFields: Record<string, string> = { Ref: ref };
    codes.forEach((code, i) => {
      addFields[`Codes[${i}]`] = code;
    });
    const r2 = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "add-parcel-to-delivery-note",
      addFields,
    );
    if (!r2.ok) throw new Error(r2.errorMessage || "Add parcels to BL failed");

    const r3 = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "save-delivery-note",
      { Ref: ref },
    );
    if (!r3.ok) throw new Error(r3.errorMessage || "Save BL failed");

    const pdfs = pdfUrlsForDeliveryNoteRef(ref);
    const parcels: ParcelRow[] = codes.map((trackingNumber) => ({
      orderId: "",
      orderNumber: "",
      trackingNumber,
    }));

    const noteId: Id<"ozonDeliveryNotes"> = await ctx.runMutation(
      internal.deliveryNotes.record,
      {
        tenantId: args.tenantId,
        ref,
        ...pdfs,
        parcelsJson: JSON.stringify(parcels),
        parcelCount: parcels.length,
        createdByUserId: me.id as Id<"users">,
      },
    );

    return { ok: true as const, noteId, ref, ...pdfs, parcelCount: parcels.length };
  },
});
