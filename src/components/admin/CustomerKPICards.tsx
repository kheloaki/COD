'use client'

import { useEffect, useState } from 'react'
import { getTenantSelection } from '@/lib/tenant-client'

interface CustomerMetrics {
  totalCustomers: number
  newCustomers: number
  activeCustomers: number
  totalOrders: number
}

export function CustomerKPICards() {
  const [metrics, setMetrics] = useState<CustomerMetrics | null>(null)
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

      const res = await fetch(`/api/admin/customers?${params}`)
      const data = await res.json()
      const customers = data.customers || []

      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

      setMetrics({
        totalCustomers: customers.length,
        newCustomers: customers.filter((c: { createdAt: string }) => {
          return new Date(c.createdAt) >= sevenDaysAgo
        }).length,
        activeCustomers: customers.filter(
          (c: { orders?: unknown[] }) => c.orders && c.orders.length > 0,
        ).length,
        totalOrders: customers.reduce(
          (sum: number, c: { orders?: unknown[] }) =>
            sum + (c.orders?.length || 0),
          0,
        ),
      })
    } catch (error) {
      console.error('Failed to fetch metrics:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading || !metrics) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 font-medium text-neutral-500">
        Loading...
      </div>
    )
  }

  const cards = [
    { title: 'Total Customers', value: metrics.totalCustomers },
    { title: 'New (7 days)', value: metrics.newCustomers },
    { title: 'With orders', value: metrics.activeCustomers },
    { title: 'Orders linked', value: metrics.totalOrders },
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
