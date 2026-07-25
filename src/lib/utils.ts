import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(
  amountInt: number,
  currencySymbol = "DH",
  position: "before" | "after" = "after",
) {
  const value = (amountInt / 100).toLocaleString("fr-MA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return position === "before"
    ? `${currencySymbol} ${value}`
    : `${value} ${currencySymbol}`;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  LEAD: "Lead",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  REFUSED: "Refused",
  RETURNED: "Returned",
};

export const ORDER_STATUS_COLORS: Record<string, string> = {
  LEAD: "bg-amber-100 text-amber-800 border-amber-200",
  CONFIRMED: "bg-sky-100 text-sky-800 border-sky-200",
  SHIPPED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  REFUSED: "bg-rose-100 text-rose-800 border-rose-200",
  RETURNED: "bg-neutral-100 text-neutral-700 border-neutral-200",
};
