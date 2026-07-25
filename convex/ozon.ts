import { v } from "convex/values";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import { api, internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { canAccessTenant, getAdminUser } from "./lib/permissions";
import {
  CodOrderStatus,
  extractOzonLastTrackingStatut,
  mapOzonLabelToOrderStatus,
  mapOzonLabelToShipmentStatus,
  buildOzonParcelAddress,
  normalizeMoroccanPhone,
  orderStatusRank,
  OZON_ADDRESS_MIN_LEN,
  OZON_PROVIDER,
  ozonBaseUrl,
  parseOzonAddParcelResponse,
  resolveOzonCityId,
  parseCityMapJson,
} from "./lib/ozon";
import { isoTime, withId } from "./lib/serialize";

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
  fields: Record<string, string>,
): Promise<{ ok: boolean; status: number; json: unknown; text: string }> {
  const { body, contentType } = buildMultipart(fields);
  const url = `${ozonBaseUrl(customerId, apiKey)}/${endpoint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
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
    return { ok: res.ok, status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

export const getShipContext = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) return null;
    const [customer, items, integration, existingShipments] = await Promise.all([
      ctx.db.get(order.customerId),
      ctx.db
        .query("orderItems")
        .withIndex("by_order", (q) => q.eq("orderId", order._id))
        .collect(),
      ctx.db
        .query("integrations")
        .withIndex("by_tenant_provider", (q) =>
          q.eq("tenantId", order.tenantId).eq("provider", OZON_PROVIDER),
        )
        .unique(),
      ctx.db
        .query("shipments")
        .withIndex("by_order", (q) => q.eq("orderId", order._id))
        .collect(),
    ]);

    const products = await Promise.all(
      items.map(async (item) => {
        const product = await ctx.db.get(item.productId);
        return { title: product?.title ?? "Produit", quantity: item.quantity };
      }),
    );

    let deliveryCityOzonId: string | null = null;
    if (customer?.city) {
      const cities = await ctx.db
        .query("deliveryCities")
        .withIndex("by_tenant", (q) => q.eq("tenantId", order.tenantId))
        .collect();
      const match = cities.find(
        (c) =>
          c.isActive &&
          c.name.toLowerCase() === customer.city!.trim().toLowerCase(),
      );
      deliveryCityOzonId = match?.ozonExpressCityId?.trim() || null;
    }

    return {
      order,
      customer,
      products,
      integration,
      existingShipments,
      deliveryCityOzonId,
    };
  },
});

export const getIntegrationSecrets = internalQuery({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("integrations")
      .withIndex("by_tenant_provider", (q) =>
        q.eq("tenantId", args.tenantId).eq("provider", OZON_PROVIDER),
      )
      .unique();
  },
});

export const listPollableOrders = internalQuery({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 40;
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_ozon_poll", (q) => q.eq("ozonStatusPollActive", true))
      .take(limit);
    return orders.map((o) => o._id);
  },
});

export const recordParcelCreated = internalMutation({
  args: {
    orderId: v.id("orders"),
    trackingId: v.string(),
    shipmentId: v.optional(v.id("shipments")),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    const now = Date.now();

    await ctx.db.patch(args.orderId, {
      deliveryCourier: OZON_PROVIDER,
      deliveryTrackingId: args.trackingId,
      deliverySubmittedAt: now,
      deliveryLastError: undefined,
      ozonStatusPollActive: true,
      ozonLastStatusLabel: "Colis créé",
      status:
        order.status === "LEAD" || order.status === "CONFIRMED"
          ? "SHIPPED"
          : order.status,
    });

    if (args.shipmentId) {
      await ctx.db.patch(args.shipmentId, {
        trackingNumber: args.trackingId,
        status: "PENDING",
        shippedAt: now,
        lastError: undefined,
        providerStatusLabel: "Colis créé",
        lastSyncedAt: now,
      });
    } else {
      await ctx.db.insert("shipments", {
        orderId: args.orderId,
        courier: OZON_PROVIDER,
        trackingNumber: args.trackingId,
        status: "PENDING",
        deliveryCost: 0,
        shippedAt: now,
        providerStatusLabel: "Colis créé",
        lastSyncedAt: now,
      });
    }
  },
});

export const recordParcelError = internalMutation({
  args: {
    orderId: v.id("orders"),
    errorMessage: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.orderId, {
      deliveryLastError: args.errorMessage,
    });
  },
});

export const applyOzonStatus = internalMutation({
  args: {
    orderId: v.id("orders"),
    statusLabel: v.string(),
    mappedOrderStatus: v.optional(
      v.union(
        v.literal("LEAD"),
        v.literal("CONFIRMED"),
        v.literal("SHIPPED"),
        v.literal("DELIVERED"),
        v.literal("REFUSED"),
        v.literal("RETURNED"),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) return { updated: false as const, orderStatus: null };
    const now = Date.now();
    const shipmentStatus = mapOzonLabelToShipmentStatus(args.statusLabel);

    const patch: Partial<Doc<"orders">> = {
      ozonLastStatusPollAt: now,
      ozonLastStatusLabel: args.statusLabel,
      deliveryLastError: undefined,
    };

    if (args.mappedOrderStatus) {
      const next = args.mappedOrderStatus as CodOrderStatus;
      if (
        orderStatusRank(next) >=
        orderStatusRank(order.status as CodOrderStatus)
      ) {
        patch.status = next;
      }
      if (next === "DELIVERED" || next === "REFUSED" || next === "RETURNED") {
        patch.ozonStatusPollActive = false;
      }
    }

    await ctx.db.patch(args.orderId, patch);

    const shipments = await ctx.db
      .query("shipments")
      .withIndex("by_order", (q) => q.eq("orderId", args.orderId))
      .collect();
    const ozonShip =
      shipments.find((s) => s.courier === OZON_PROVIDER) ?? shipments[0];
    if (ozonShip) {
      await ctx.db.patch(ozonShip._id, {
        status: shipmentStatus,
        providerStatusLabel: args.statusLabel,
        lastSyncedAt: now,
        lastError: undefined,
        deliveredAt:
          shipmentStatus === "DELIVERED" ? now : ozonShip.deliveredAt,
      });
    }

    return {
      updated: true as const,
      orderStatus: patch.status ?? order.status,
    };
  },
});

type SyncResult = {
  ok: true;
  statusLabel: string;
  mappedOrderStatus: ReturnType<typeof mapOzonLabelToOrderStatus>;
  orderStatus: string | null;
};

async function syncOrderStatusCore(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ctx: { runQuery: any; runMutation: any },
  orderId: Id<"orders">,
): Promise<SyncResult> {
  const data = (await ctx.runQuery(internal.ozon.getShipContext, {
    orderId,
  })) as {
    order: Doc<"orders">;
    integration: Doc<"integrations"> | null;
  } | null;
  if (!data?.order) throw new Error("Order not found");

  const trackingId = data.order.deliveryTrackingId;
  if (!trackingId) {
    throw new Error("No Ozon tracking on this order. Create the colis first.");
  }

  const integration = data.integration;
  if (!integration?.customerId || !integration.apiKey) {
    throw new Error("Ozon Express is not connected.");
  }

  let res = await ozonPost(
    integration.customerId,
    integration.apiKey,
    "tracking",
    { "tracking-number": trackingId },
  );
  if (!res.ok || !res.json) {
    res = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "parcel-info",
      { "tracking-number": trackingId },
    );
  }

  if (!res.ok) {
    const msg = res.text.slice(0, 400) || `HTTP ${res.status}`;
    await ctx.runMutation(internal.ozon.recordParcelError, {
      orderId,
      errorMessage: msg,
    });
    throw new Error(msg);
  }

  const label = extractOzonLastTrackingStatut(res.json) || "Statut Ozon inconnu";
  const mapped = mapOzonLabelToOrderStatus(label);

  const result = (await ctx.runMutation(internal.ozon.applyOzonStatus, {
    orderId,
    statusLabel: label,
    mappedOrderStatus: mapped ?? undefined,
  })) as { orderStatus: string | null };

  return {
    ok: true,
    statusLabel: label,
    mappedOrderStatus: mapped,
    orderStatus: result.orderStatus,
  };
}

export const createParcel = action({
  args: {
    orderId: v.id("orders"),
    cityId: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{
    ok: true;
    alreadyCreated: boolean;
    trackingId: string;
  }> => {
    const me = await ctx.runQuery(api.users.me, {});
    if (!me?.role) throw new Error("Unauthorized");
    if (me.role === "AGENT" && me.department !== "DELIVERY") {
      throw new Error("Forbidden");
    }

    const data = (await ctx.runQuery(internal.ozon.getShipContext, {
      orderId: args.orderId,
    })) as {
      order: Doc<"orders">;
      customer: Doc<"customers"> | null;
      products: Array<{ title: string; quantity: number }>;
      integration: Doc<"integrations"> | null;
      existingShipments: Doc<"shipments">[];
      deliveryCityOzonId: string | null;
    } | null;
    if (!data?.order) throw new Error("Order not found");
    if (!data.customer) throw new Error("Customer missing");

    const tenantOk =
      me.role === "SUPER_ADMIN" ||
      me.tenantId === data.order.tenantId ||
      (me.assignedProjectIds ?? []).includes(data.order.tenantId);
    if (!tenantOk) throw new Error("Forbidden");

    if (data.order.deliveryTrackingId) {
      return {
        ok: true,
        alreadyCreated: true,
        trackingId: data.order.deliveryTrackingId,
      };
    }

    const integration = data.integration;
    if (
      !integration?.enabled ||
      !integration.customerId ||
      !integration.apiKey
    ) {
      throw new Error(
        "Ozon Express is not connected for this store. Open Integrations (select the same store as the order), enable Ozon, enter Customer ID + API key, and Save.",
      );
    }

    const phone = normalizeMoroccanPhone(data.customer.phone);
    if (!phone) {
      throw new Error(
        `Invalid phone number "${data.customer.phone}". Use a Moroccan mobile like 0612345678 (10 digits starting with 06 or 07).`,
      );
    }

    const cityId =
      args.cityId?.trim() ||
      data.deliveryCityOzonId ||
      resolveOzonCityId({
        customerCity: data.customer.city,
        defaultCityId: integration.defaultCityId,
        cityMap: parseCityMapJson(integration.cityMapJson) ?? null,
      });

    if (!cityId) {
      throw new Error(
        "Ozon city not linked. Open Cities, connect this city to an Ozon city, or set a default city ID in Integrations.",
      );
    }

    const nature =
      data.products
        .map((p) => p.title)
        .filter(Boolean)
        .join(" + ")
        .slice(0, 180) || data.order.orderNumber;

    const priceMad = (Math.max(0, data.order.total) / 100).toFixed(2);
    const address = buildOzonParcelAddress(data.customer);
    if (!address) {
      const current = [data.customer.address1, data.customer.address2]
        .filter(Boolean)
        .join(", ")
        .trim();
      throw new Error(
        `Invalid address length${current ? ` ("${current}")` : ""}. Edit the order address — Ozon needs at least ${OZON_ADDRESS_MIN_LEN} characters (street + city).`,
      );
    }

    const fields: Record<string, string> = {
      "tracking-number": data.order.orderNumber,
      "parcel-receiver": data.customer.fullName,
      "parcel-phone": phone,
      "parcel-city": cityId,
      "parcel-address": address,
      "parcel-note": `Commande ${data.order.orderNumber}`.slice(0, 500),
      "parcel-price": priceMad,
      "parcel-nature": nature.slice(0, 200),
      "parcel-stock": "0",
      "parcel-open": "1",
      "parcel-fragile": "0",
      "parcel-replace": "0",
      products: JSON.stringify([
        { ref: data.order.orderNumber.slice(0, 32), qnty: 1 },
      ]),
    };

    const res = await ozonPost(
      integration.customerId,
      integration.apiKey,
      "add-parcel",
      fields,
    );

    if (!res.ok) {
      const msg =
        (res.json &&
        typeof res.json === "object" &&
        "MESSAGE" in (res.json as object) &&
        typeof (res.json as { MESSAGE?: unknown }).MESSAGE === "string"
          ? (res.json as { MESSAGE: string }).MESSAGE
          : null) ||
        res.text.slice(0, 400) ||
        `HTTP ${res.status}`;
      await ctx.runMutation(internal.ozon.recordParcelError, {
        orderId: args.orderId,
        errorMessage: msg,
      });
      throw new Error(msg);
    }

    const parsed = parseOzonAddParcelResponse(res.json);
    if (!parsed.ok) {
      await ctx.runMutation(internal.ozon.recordParcelError, {
        orderId: args.orderId,
        errorMessage: parsed.errorMessage,
      });
      throw new Error(parsed.errorMessage);
    }

    const trackingId = parsed.trackingId?.trim() || data.order.orderNumber;
    const existingOzon = data.existingShipments.find(
      (s) => s.courier === OZON_PROVIDER,
    );

    await ctx.runMutation(internal.ozon.recordParcelCreated, {
      orderId: args.orderId,
      trackingId,
      shipmentId: existingOzon?._id,
    });

    return {
      ok: true,
      alreadyCreated: false,
      trackingId,
    };
  },
});

export const syncStatus = action({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args): Promise<SyncResult> => {
    const me = await ctx.runQuery(api.users.me, {});
    if (!me?.role) throw new Error("Unauthorized");

    const data = (await ctx.runQuery(internal.ozon.getShipContext, {
      orderId: args.orderId,
    })) as { order: Doc<"orders"> } | null;
    if (!data?.order) throw new Error("Order not found");

    const tenantOk =
      me.role === "SUPER_ADMIN" ||
      me.tenantId === data.order.tenantId ||
      (me.assignedProjectIds ?? []).includes(data.order.tenantId);
    if (!tenantOk) throw new Error("Forbidden");

    return await syncOrderStatusCore(ctx, args.orderId);
  },
});

export const syncStatusInternal = internalAction({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args): Promise<SyncResult> => {
    return await syncOrderStatusCore(ctx, args.orderId);
  },
});

export const pollActiveStatuses = internalAction({
  args: {},
  handler: async (
    ctx,
  ): Promise<{ polled: number; ok: number; failed: number }> => {
    const ids = (await ctx.runQuery(internal.ozon.listPollableOrders, {
      limit: 40,
    })) as Id<"orders">[];
    let ok = 0;
    let failed = 0;
    for (const orderId of ids) {
      try {
        await ctx.runAction(internal.ozon.syncStatusInternal, { orderId });
        ok += 1;
      } catch {
        failed += 1;
      }
    }
    return { polled: ids.length, ok, failed };
  },
});

function extractOzonCheckApi(json: unknown): {
  result: string | null;
  message: string | null;
} {
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    return { result: null, message: null };
  }
  const root = json as Record<string, unknown>;
  const block =
    root.CHECK_API ??
    root["CHECK-API"] ??
    root.check_api ??
    root.CheckApi;
  if (!block || typeof block !== "object" || Array.isArray(block)) {
    return { result: null, message: null };
  }
  const b = block as Record<string, unknown>;
  return {
    result: typeof b.RESULT === "string" ? b.RESULT.trim() : null,
    message: typeof b.MESSAGE === "string" ? b.MESSAGE.trim() : null,
  };
}

function isOzonAuthFailure(status: number, text: string, json: unknown): boolean {
  if (status === 401 || status === 403) return true;
  const check = extractOzonCheckApi(json);
  if (check.result && /^(ERROR|FAIL|FAILED|INVALID)$/i.test(check.result)) {
    return true;
  }
  const blob = `${check.message ?? ""} ${text}`.toLowerCase();
  // Success responses say "Valide API Key" — do NOT treat that as failure.
  if (/valide\s+api\s*key|valid\s+api\s*key|api\s*key\s*valide/i.test(blob)) {
    return false;
  }
  return (
    /invalid\s+api\s*key|api\s*key\s*(invalide|incorrect|wrong|invalid)|clé\s*api\s*invalide|unauthorized|interdit|accès\s*refusé|access\s*denied|customer\s*(not\s*found|inconnu)/i.test(
      blob,
    )
  );
}

export const testConnection = action({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, args) => {
    const me = await ctx.runQuery(api.users.me, {});
    if (!me?.role || me.role === "AGENT") throw new Error("Forbidden");

    const tenantOk =
      me.role === "SUPER_ADMIN" ||
      me.tenantId === args.tenantId ||
      (me.assignedProjectIds ?? []).includes(args.tenantId);
    if (!tenantOk) throw new Error("Forbidden");

    const full = await ctx.runQuery(internal.ozon.getIntegrationSecrets, {
      tenantId: args.tenantId,
    });
    if (!full?.customerId || !full.apiKey) {
      throw new Error("Save Customer ID and API key first");
    }

    const res = await ozonPost(full.customerId, full.apiKey, "parcel-info", {
      "tracking-number": "TEST-CONNECTION",
    });

    if (isOzonAuthFailure(res.status, res.text || "", res.json)) {
      const check = extractOzonCheckApi(res.json);
      throw new Error(
        check.message?.trim() ||
          `Invalid Ozon credentials (HTTP ${res.status})`,
      );
    }

    // HTTP/network ok, or CHECK_API success — unknown tracking is fine for a credential probe
    const check = extractOzonCheckApi(res.json);
    const validKey =
      (check.result && /^(SUCCESS|OK|VALID)$/i.test(check.result)) ||
      /valide\s+api\s*key|valid\s+api\s*key/i.test(check.message ?? "") ||
      res.ok ||
      Boolean(res.json);

    if (!validKey && !res.ok) {
      throw new Error(
        `Ozon request failed (HTTP ${res.status}): ${(res.text || "").slice(0, 200)}`,
      );
    }

    return {
      ok: true as const,
      httpStatus: res.status,
      checkApi: check.message || check.result || "OK",
    };
  },
});

export const shipmentForOrder = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const me = await getAdminUser(ctx);
    if (!me) return null;
    const order = await ctx.db.get(args.orderId);
    if (!order || !canAccessTenant(me, order.tenantId)) return null;
    const shipments = await ctx.db
      .query("shipments")
      .withIndex("by_order", (q) => q.eq("orderId", args.orderId))
      .collect();
    return {
      deliveryCourier: order.deliveryCourier ?? null,
      deliveryTrackingId: order.deliveryTrackingId ?? null,
      deliveryLastError: order.deliveryLastError ?? null,
      ozonLastStatusLabel: order.ozonLastStatusLabel ?? null,
      ozonLastStatusPollAt: isoTime(order.ozonLastStatusPollAt),
      ozonStatusPollActive: order.ozonStatusPollActive ?? false,
      shipments: shipments.map((s) => ({
        ...withId(s),
        shippedAt: isoTime(s.shippedAt),
        deliveredAt: isoTime(s.deliveredAt),
        lastSyncedAt: isoTime(s.lastSyncedAt),
      })),
    };
  },
});
