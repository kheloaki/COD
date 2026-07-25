import { Id, TableNames } from "../_generated/dataModel";

export function withId<T extends { _id: Id<TableNames> }>(
  doc: T,
): T & { id: Id<TableNames> } {
  return { ...doc, id: doc._id };
}

export function isoTime(ts?: number | null): string | null {
  if (ts == null) return null;
  return new Date(ts).toISOString();
}

export function docWithMeta<T extends { _id: Id<TableNames>; _creationTime: number }>(
  doc: T,
) {
  return {
    ...withId(doc),
    createdAt: isoTime(doc._creationTime),
  };
}

export type LocationStockEntry = {
  warehouseId: string;
  quantity: number;
};

export function parseLocationStock(raw: unknown): LocationStockEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (e): e is LocationStockEntry =>
      typeof e === "object" &&
      e !== null &&
      "warehouseId" in e &&
      "quantity" in e &&
      typeof (e as LocationStockEntry).warehouseId === "string" &&
      typeof (e as LocationStockEntry).quantity === "number",
  );
}

export function sumLocationStock(entries: LocationStockEntry[]): number {
  return entries.reduce((sum, e) => sum + e.quantity, 0);
}

export function adjustLocationStock(
  entries: LocationStockEntry[],
  warehouseId: string,
  delta: number,
): LocationStockEntry[] {
  const next = [...entries];
  const idx = next.findIndex((e) => e.warehouseId === warehouseId);
  if (idx >= 0) {
    const newQty = next[idx].quantity + delta;
    if (newQty <= 0) {
      next.splice(idx, 1);
    } else {
      next[idx] = { warehouseId, quantity: newQty };
    }
  } else if (delta > 0) {
    next.push({ warehouseId, quantity: delta });
  }
  return next;
}
