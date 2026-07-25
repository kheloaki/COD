/**
 * Utility functions for formatting currency in admin panel
 * Uses tenant currency settings from the database
 */

export interface CurrencySettings {
  currency: string
  currencySymbol: string | null
  currencyPosition: 'before' | 'after'
}

/**
 * Format a money amount stored as minor units (×100) for display.
 */
export function formatCurrency(
  amount: number,
  settings: CurrencySettings
): string {
  const value = (amount / 100).toFixed(2)
  const symbol = settings.currencySymbol || settings.currency

  if (settings.currencyPosition === 'before') {
    return `${symbol} ${value}`
  } else {
    return `${value} ${symbol}`
  }
}

/**
 * Get currency symbol or code
 */
export function getCurrencySymbol(settings: CurrencySettings): string {
  return settings.currencySymbol || settings.currency
}

/**
 * Default currency settings (fallback when no tenant is selected)
 */
export const DEFAULT_CURRENCY: CurrencySettings = {
  currency: 'XOF',
  currencySymbol: 'CFA',
  currencyPosition: 'after',
}

/** Build currency settings from tenant fields (with sensible fallbacks). */
export function currencySettingsFromTenant(tenant?: {
  currency?: string | null
  currencySymbol?: string | null
  currencyPosition?: string | null
} | null): CurrencySettings {
  if (!tenant) return DEFAULT_CURRENCY
  return {
    currency: tenant.currency || DEFAULT_CURRENCY.currency,
    currencySymbol:
      tenant.currencySymbol || tenant.currency || DEFAULT_CURRENCY.currencySymbol,
    currencyPosition:
      tenant.currencyPosition === 'before' ? 'before' : 'after',
  }
}

