'use client'

import { useEffect, useState } from 'react'
import { getTenantSelection } from '@/lib/tenant-client'
import { useCurrency } from '@/hooks/use-currency'

interface ProductMetrics {
  totalProducts: number
  activeProducts: number
  lowStockProducts: number
  catalogValue: number
}

export function ProductKPICards() {
  const { formatCurrency } = useCurrency()
  const [metrics, setMetrics] = useState<ProductMetrics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchMetrics()
    const onTenant = () => fetchMetrics()
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [])

  const fetchMetrics = async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)

      const res = await fetch(`/api/admin/products?${params}`)
      const data = await res.json()
      const products = data.products || []

      const totalProducts = products.length
      const activeProducts = products.filter(
        (p: { status: string }) => p.status === 'ACTIVE',
      ).length
      const lowStockProducts = products.filter(
        (p: {
          variants?: Array<{ stockQty: number }>
          stockQty?: number
        }) => {
          if (p.variants && p.variants.length > 0) {
            const totalStock = p.variants.reduce(
              (sum, v) => sum + v.stockQty,
              0,
            )
            return totalStock < 10
          }
          return (p.stockQty ?? 0) < 10
        },
      ).length

      const catalogValue = products.reduce(
        (sum: number, p: { priceInt?: number }) => sum + (p.priceInt || 0),
        0,
      )

      setMetrics({
        totalProducts,
        activeProducts,
        lowStockProducts,
        catalogValue,
      })
    } catch (error) {
      console.error('Failed to fetch metrics:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading || !metrics) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-neutral-500">
        Loading...
      </div>
    )
  }

  const cards = [
    { title: 'Total Products', value: String(metrics.totalProducts) },
    { title: 'Active', value: String(metrics.activeProducts) },
    { title: 'Low stock', value: String(metrics.lowStockProducts) },
    {
      title: 'Catalog value',
      value: formatCurrency(metrics.catalogValue),
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 overflow-x-auto">
      {cards.map((card) => (
        <div
          key={card.title}
          className="bg-white rounded-[2rem] border border-neutral-100 shadow-sm p-8 min-w-[240px] hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex flex-col gap-4">
            <span className="text-xl font-bold text-slate-800">{card.title}</span>
            <h3 className="text-5xl font-extrabold text-slate-900 tracking-tight">
              {card.value}
            </h3>
          </div>
        </div>
      ))}
    </div>
  )
}
