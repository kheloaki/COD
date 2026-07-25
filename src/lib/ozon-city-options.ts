import { DEFAULT_OZON_CITY_MAP } from "@/lib/ozon-city-map";

const ARABIC_RE = /[\u0600-\u06FF]/;

/** Prefer a French / Latin display name for each Ozon city ID. */
function pickFrenchName(current: string | undefined, candidate: string): string {
  const candArabic = ARABIC_RE.test(candidate);
  if (!current) return candidate;
  const curArabic = ARABIC_RE.test(current);
  if (curArabic && !candArabic) return candidate;
  if (!curArabic && candArabic) return current;
  // Prefer shorter / cleaner French labels (avoid long district noise when equal script)
  if (candidate.length < current.length) return candidate;
  return current;
}

/**
 * All Ozon cities for order forms: French name as value/label, linked to parcel-city ID.
 * Arabic-only keys are skipped when a Latin name exists for the same ID.
 */
export function getFrenchOzonCityOptions(): {
  value: string;
  label: string;
  ozonId: string;
}[] {
  const byId = new Map<string, string>();
  for (const [name, id] of Object.entries(DEFAULT_OZON_CITY_MAP)) {
    if (!id?.trim() || !name.trim()) continue;
    byId.set(id, pickFrenchName(byId.get(id), name.trim()));
  }

  return Array.from(byId.entries())
    .map(([ozonId, name]) => ({
      value: name,
      label: name,
      ozonId,
    }))
    .filter((o) => !ARABIC_RE.test(o.label))
    .sort((a, b) =>
      a.label.localeCompare(b.label, "fr", { sensitivity: "base" }),
    );
}

/** Deduped Ozon city options for linking (id as value). */
export function getOzonCityLinkOptions(): { value: string; label: string }[] {
  return getFrenchOzonCityOptions().map((o) => ({
    value: o.ozonId,
    label: `${o.label} · ${o.ozonId}`,
  }));
}
