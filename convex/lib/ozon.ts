/**
 * Ozon Express helpers (api.ozonexpress.ma) — ported from LART SYSTEM patterns.
 * Auth: URL path includes customerId + apiKey (not headers).
 */

import { DEFAULT_OZON_CITY_MAP, OZON_CITY_ALIASES } from "./ozonCityMapData";

export const OZON_PROVIDER = "ozon_express" as const;

export type OzonSubmitResult =
  | { ok: true; trackingId: string | null }
  | { ok: false; errorMessage: string };

export type CodOrderStatus =
  | "LEAD"
  | "CONFIRMED"
  | "SHIPPED"
  | "DELIVERED"
  | "REFUSED"
  | "RETURNED";

export type CodShipmentStatus =
  | "PENDING"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "FAILED"
  | "RETURNED";

function normKey(k: string): string {
  return k.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

function normLabel(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function ozonBaseUrl(customerId: string, apiKey: string): string {
  return `https://api.ozonexpress.ma/customers/${encodeURIComponent(customerId)}/${encodeURIComponent(apiKey)}`;
}

export function extractOzonParcelTrackingId(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const o = data as Record<string, unknown>;
  const keys = [
    "TRACKING-NUMBER",
    "trackingId",
    "tracking_id",
    "awb",
    "reference",
    "colisId",
  ];
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  for (const [k, v] of Object.entries(o)) {
    if (normKey(k) !== "TRACKINGNUMBER") continue;
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  for (const v of Object.values(o)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const t = extractOzonParcelTrackingId(v);
      if (t) return t;
    }
  }
  return null;
}

function getAddParcelBlock(json: unknown): Record<string, unknown> | null {
  if (!json || typeof json !== "object") return null;
  for (const [k, v] of Object.entries(json as Record<string, unknown>)) {
    if (
      normKey(k) === "ADDPARCEL" &&
      v &&
      typeof v === "object" &&
      !Array.isArray(v)
    ) {
      return v as Record<string, unknown>;
    }
  }
  return null;
}

export function parseOzonAddParcelResponse(json: unknown): OzonSubmitResult {
  const block = getAddParcelBlock(json);
  if (block) {
    const result =
      typeof block.RESULT === "string" ? block.RESULT.toUpperCase() : "";
    const message =
      typeof block.MESSAGE === "string" ? block.MESSAGE : "Ozon add-parcel error";
    if (result === "ERROR") {
      return { ok: false, errorMessage: message };
    }
    return {
      ok: true,
      trackingId:
        extractOzonParcelTrackingId(block) ?? extractOzonParcelTrackingId(json),
    };
  }
  if (json && typeof json === "object") {
    const root = json as Record<string, unknown>;
    const r = typeof root.RESULT === "string" ? root.RESULT.toUpperCase() : "";
    if (r === "ERROR") {
      return {
        ok: false,
        errorMessage:
          typeof root.MESSAGE === "string" ? root.MESSAGE : "Ozon error",
      };
    }
  }
  return { ok: true, trackingId: extractOzonParcelTrackingId(json) };
}

/** Prefer TRACKING.LAST_TRACKING.STATUT */
export function extractOzonLastTrackingStatut(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const root = data as Record<string, unknown>;
  const trackingBlock =
    root.TRACKING ?? root.tracking ?? root.Tracking ?? root.TRACK ?? root.track;
  if (trackingBlock && typeof trackingBlock === "object" && !Array.isArray(trackingBlock)) {
    const tb = trackingBlock as Record<string, unknown>;
    const last =
      tb.LAST_TRACKING ??
      tb["LAST-TRACKING"] ??
      tb.LASTTRACKING ??
      tb.last_tracking ??
      tb.LastTracking;
    if (last && typeof last === "object" && !Array.isArray(last)) {
      const lo = last as Record<string, unknown>;
      for (const k of ["STATUT", "STATUS", "ETAT", "STATE", "statut", "status"]) {
        const v = lo[k];
        if (typeof v === "string" && v.trim()) return v.trim();
      }
    }
  }
  return deepFindStatusLabel(data);
}

function deepFindStatusLabel(obj: unknown, depth = 0): string | null {
  if (depth > 12 || !obj || typeof obj !== "object") return null;
  if (Array.isArray(obj)) {
    for (const el of obj) {
      const s = deepFindStatusLabel(el, depth + 1);
      if (s) return s;
    }
    return null;
  }
  const o = obj as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    const nk = normKey(k);
    if (
      (nk === "STATUT" || nk === "STATUS" || nk === "ETAT") &&
      typeof v === "string" &&
      v.trim().length >= 3 &&
      !/^(SUCCESS|ERROR|OK|FAIL)$/i.test(v)
    ) {
      return v.trim();
    }
  }
  for (const v of Object.values(o)) {
    const s = deepFindStatusLabel(v, depth + 1);
    if (s) return s;
  }
  return null;
}

/**
 * Map Ozon status label → COD-CRM order status.
 * Returns null when we should not auto-change order status (refus/retour/etc).
 */
export function mapOzonLabelToOrderStatus(
  label: string,
): CodOrderStatus | null {
  const n = normLabel(label);
  if (!n) return null;

  if (
    n.includes("non livre") ||
    n.includes("annul") ||
    n.includes("retourn") ||
    n.includes("refus") ||
    n.includes("retour") ||
    n.includes("hors zone") ||
    n.includes("hors-zone")
  ) {
    if (n.includes("refus")) return "REFUSED";
    if (n.includes("retour") || n.includes("retourn")) return "RETURNED";
    return null;
  }

  if (
    n.includes("livreur") ||
    n.includes("en livraison") ||
    n.includes("delivering") ||
    n.includes("en cours") ||
    n.includes("expedie") ||
    n.includes("ramasse") ||
    n.includes("transit") ||
    n.includes("hub") ||
    n.includes("en voyage") ||
    n.includes("injoignable") ||
    n.includes("out for delivery")
  ) {
    return "SHIPPED";
  }

  if (
    n.includes("livre") ||
    n.includes("delivered") ||
    n.includes("cloture") ||
    n.includes("remis au destinataire") ||
    n.includes("proof of delivery")
  ) {
    return "DELIVERED";
  }

  if (
    n.includes("pret") ||
    n.includes("enregistre") ||
    n.includes("attente ramassage") ||
    (n.includes("nouveau") && n.includes("colis")) ||
    n.includes("created") ||
    n.includes("registered")
  ) {
    return "SHIPPED";
  }

  return null;
}

export function mapOzonLabelToShipmentStatus(
  label: string,
): CodShipmentStatus {
  const order = mapOzonLabelToOrderStatus(label);
  if (order === "DELIVERED") return "DELIVERED";
  if (order === "REFUSED" || order === "RETURNED") {
    return order === "RETURNED" ? "RETURNED" : "FAILED";
  }
  if (order === "SHIPPED") return "IN_TRANSIT";
  return "PENDING";
}

/** Forward-only rank so sync never moves status backward */
export function orderStatusRank(status: CodOrderStatus): number {
  switch (status) {
    case "LEAD":
      return 0;
    case "CONFIRMED":
      return 1;
    case "SHIPPED":
      return 2;
    case "DELIVERED":
      return 3;
    case "REFUSED":
    case "RETURNED":
      return 4;
    default:
      return 0;
  }
}

export function normalizeOzonCityName(value: string): string {
  return value
    .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g, " ")
    .replace(/[-–—_/|,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveOzonCityId(opts: {
  customerCity?: string | null;
  defaultCityId?: string | null;
  cityMap?: Record<string, string> | null;
}): string | null {
  const city = opts.customerCity?.trim();
  if (!city) {
    return opts.defaultCityId?.trim() || null;
  }

  const merged: Record<string, string> = {
    ...DEFAULT_OZON_CITY_MAP,
    ...(opts.cityMap && typeof opts.cityMap === "object" ? opts.cityMap : {}),
  };

  const candidates = Array.from(
    new Set([city, normalizeOzonCityName(city)].filter((c) => c.length > 0)),
  );

  for (const candidate of candidates) {
    const direct = merged[candidate];
    if (typeof direct === "string" && direct.trim()) return direct.trim();

    const lower = candidate.toLowerCase();
    for (const [k, v] of Object.entries(merged)) {
      if (k.toLowerCase() === lower && typeof v === "string" && v.trim()) {
        return v.trim();
      }
    }

    const alias = OZON_CITY_ALIASES[lower];
    if (alias) return alias;
  }

  const latin = normalizeOzonCityName(city);
  const lowerLatin = latin.toLowerCase();

  // "Casablanca" → district / prefixed entries
  if (lowerLatin.length >= 3) {
    const prefixHits = Object.entries(merged).filter(([k]) => {
      const nk = normalizeOzonCityName(k).toLowerCase();
      return nk === lowerLatin || nk.startsWith(`${lowerLatin} `);
    });
    if (prefixHits.length === 1) return prefixHits[0][1].trim();
    if (prefixHits.length > 1) {
      const centre = prefixHits.find(([k]) =>
        /centre|center|ville/i.test(k),
      );
      return (centre ?? prefixHits[0])[1].trim();
    }
  }

  // Loose contains only on Latin keys (avoid Arabic substring collisions)
  if (lowerLatin.length >= 4) {
    for (const [k, v] of Object.entries(merged)) {
      if (/[\u0600-\u06FF]/.test(k)) continue;
      const nk = normalizeOzonCityName(k).toLowerCase();
      if (!nk) continue;
      if (
        (nk.includes(lowerLatin) || lowerLatin.includes(nk)) &&
        typeof v === "string" &&
        v.trim()
      ) {
        return v.trim();
      }
    }
  }

  return opts.defaultCityId?.trim() || null;
}

export function maskSecret(value: string | undefined | null): string | null {
  if (!value) return null;
  if (value.length <= 4) return "••••";
  return `••••${value.slice(-4)}`;
}

/** Walk Ozon JSON for RESULT: ERROR + MESSAGE. */
export function ozonDeepFindErrorMessage(
  obj: unknown,
  depth = 0,
): string | null {
  if (depth > 14 || obj == null) return null;
  if (typeof obj !== "object") return null;
  if (Array.isArray(obj)) {
    for (const el of obj) {
      const e = ozonDeepFindErrorMessage(el, depth + 1);
      if (e) return e;
    }
    return null;
  }
  const o = obj as Record<string, unknown>;
  const result = typeof o.RESULT === "string" ? o.RESULT.toUpperCase() : "";
  if (result === "ERROR" && typeof o.MESSAGE === "string" && o.MESSAGE.trim()) {
    return o.MESSAGE.trim();
  }
  for (const v of Object.values(o)) {
    const e = ozonDeepFindErrorMessage(v, depth + 1);
    if (e) return e;
  }
  return null;
}

/** Ozon BL responses may nest ref under various keys */
export function extractDeliveryNoteRef(json: unknown): string | null {
  if (!json || typeof json !== "object") return null;
  const o = json as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    const nk = k.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    if (nk === "REF" && typeof v === "string" && v.trim()) return v.trim();
  }
  for (const v of Object.values(o)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const r = extractDeliveryNoteRef(v);
      if (r) return r;
    }
  }
  return null;
}

export function pdfUrlsForDeliveryNoteRef(ref: string) {
  const q = encodeURIComponent(ref);
  return {
    pdfStandard: `https://client.ozoneexpress.ma/pdf-delivery-note?dn-ref=${q}`,
    pdfTicketsA4: `https://client.ozoneexpress.ma/pdf-delivery-note-tickets?dn-ref=${q}`,
    pdfTickets10cm: `https://client.ozoneexpress.ma/pdf-delivery-note-tickets-4-4?dn-ref=${q}`,
  };
}

/**
 * Normalize a Moroccan mobile for Ozon (`06XXXXXXXX` / `07XXXXXXXX`).
 * Accepts +212 / 212 prefixes. Returns null if invalid.
 */
export function normalizeMoroccanPhone(raw: string | undefined | null): string | null {
  if (!raw?.trim()) return null;
  let digits = raw.replace(/[^\d]/g, "");
  if (digits.startsWith("212") && digits.length >= 12) {
    digits = `0${digits.slice(3)}`;
  }
  if (digits.length === 9 && (digits.startsWith("6") || digits.startsWith("7"))) {
    digits = `0${digits}`;
  }
  if (/^0[67]\d{8}$/.test(digits)) return digits;
  return null;
}

/** Ozon rejects very short / very long parcel-address values. */
export const OZON_ADDRESS_MIN_LEN = 10;
export const OZON_ADDRESS_MAX_LEN = 200;

/**
 * Build parcel-address for Ozon. Returns null when still too short after
 * combining address + city (caller should ask the user to edit).
 */
export function buildOzonParcelAddress(customer: {
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
}): string | null {
  const parts = [customer.address1, customer.address2]
    .map((p) => (p ?? "").trim())
    .filter(Boolean);
  let address = parts.join(", ").trim();
  const city = (customer.city ?? "").trim();

  if (!address && city) {
    address = `${city} — adresse à préciser`;
  }
  if (address && city && !address.toLowerCase().includes(city.toLowerCase())) {
    address = `${address}, ${city}`;
  }
  address = address.trim();
  if (address.length < OZON_ADDRESS_MIN_LEN) return null;
  return address.slice(0, OZON_ADDRESS_MAX_LEN);
}

/** Parse city map stored as JSON string (Convex forbids non-ASCII object keys). */
export function parseCityMapJson(
  raw: string | undefined | null,
): Record<string, string> | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) out[k] = v.trim();
      else if (typeof v === "number" && Number.isFinite(v)) out[k] = String(v);
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}
