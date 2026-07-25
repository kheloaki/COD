export const STORE_CATEGORIES = [
  { value: "fashion", label: "Fashion & Apparel" },
  { value: "cosmetics", label: "Cosmetics & Beauty" },
  { value: "electronics", label: "Electronics" },
  { value: "health", label: "Health & Wellness" },
  { value: "home", label: "Home & Living" },
  { value: "food", label: "Food & Grocery" },
  { value: "kids", label: "Kids & Baby" },
  { value: "sports", label: "Sports" },
  { value: "other", label: "Other" },
] as const;

export const COUNTRIES = [
  { value: "MA", label: "Morocco", currency: "MAD", symbol: "DH" },
  { value: "SN", label: "Senegal", currency: "XOF", symbol: "CFA" },
  { value: "CI", label: "Côte d'Ivoire", currency: "XOF", symbol: "CFA" },
  { value: "ML", label: "Mali", currency: "XOF", symbol: "CFA" },
  { value: "BF", label: "Burkina Faso", currency: "XOF", symbol: "CFA" },
  { value: "TN", label: "Tunisia", currency: "TND", symbol: "DT" },
  { value: "DZ", label: "Algeria", currency: "DZD", symbol: "DA" },
  { value: "FR", label: "France", currency: "EUR", symbol: "€" },
  { value: "BE", label: "Belgium", currency: "EUR", symbol: "€" },
  { value: "AE", label: "UAE", currency: "AED", symbol: "AED" },
  { value: "SA", label: "Saudi Arabia", currency: "SAR", symbol: "SAR" },
  { value: "US", label: "United States", currency: "USD", symbol: "$" },
] as const;

export const CURRENCIES = [
  { value: "MAD", symbol: "DH", label: "MAD (DH)" },
  { value: "XOF", symbol: "CFA", label: "XOF (CFA)" },
  { value: "EUR", symbol: "€", label: "EUR (€)" },
  { value: "USD", symbol: "$", label: "USD ($)" },
  { value: "TND", symbol: "DT", label: "TND (DT)" },
  { value: "DZD", symbol: "DA", label: "DZD (DA)" },
  { value: "AED", symbol: "AED", label: "AED" },
  { value: "SAR", symbol: "SAR", label: "SAR" },
] as const;

export function currencySymbolFor(code: string): string {
  return CURRENCIES.find((c) => c.value === code)?.symbol ?? code;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
