'use client'

import { useEffect, useState } from 'react'
import {
  formatCurrency as formatCurrencyUtil,
  getCurrencySymbol,
  DEFAULT_CURRENCY,
  currencySettingsFromTenant,
  type CurrencySettings,
} from '@/lib/admin-currency'
import { getTenantSelection } from '@/lib/tenant-client'

export function useCurrency() {
  const [currency, setCurrency] = useState<CurrencySettings>(DEFAULT_CURRENCY)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchCurrency()
    
    // Listen for tenant changes
    const handleTenantChange = () => {
      fetchCurrency()
    }
    window.addEventListener('cg-tenant-changed', handleTenantChange)
    
    return () => {
      window.removeEventListener('cg-tenant-changed', handleTenantChange)
    }
  }, [])

  const fetchCurrency = async () => {
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') {
        params.append('tenantId', sel.tenantId)
      }
      
      const res = await fetch(`/api/admin/currency?${params.toString()}`)
      if (res.ok) {
        const data = await res.json()
        // API returns flat tenant currency fields, not `{ currency: CurrencySettings }`.
        setCurrency(currencySettingsFromTenant(data))
      }
    } catch (error) {
      console.error('Failed to fetch currency:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (amount: number): string => {
    return formatCurrencyUtil(amount, currency)
  }

  const symbol = getCurrencySymbol(currency)

  return {
    currency,
    formatCurrency,
    symbol,
    loading,
  }
}

