'use client'

import { useEffect, useState } from 'react'
import { getTenantSelection } from '@/lib/tenant-client'

interface OrderMetrics {
  totalOrders: number
  orderItems: number
  returnsOrders: number
  fulfilledOrders: number
}

export function OrderKPICards() {
  const [metrics, setMetrics] = useState<OrderMetrics | null>(null)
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
      const params = new URLSearchParams({ limit: '200' })
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)

      const res = await fetch(`/api/admin/orders?${params}`)
      const data = await res.json()
      const orders = data.orders || []

      setMetrics({
        totalOrders: orders.length,
        orderItems: orders.reduce(
          (sum: number, o: { items?: unknown[] }) => sum + (o.items?.length || 0),
          0,
        ),
        returnsOrders: orders.filter(
          (o: { status: string }) => o.status === 'RETURNED',
        ).length,
        fulfilledOrders: orders.filter(
          (o: { status: string }) => o.status === 'DELIVERED',
        ).length,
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
    { title: 'Total Orders', value: metrics.totalOrders },
    { title: 'Order items', value: metrics.orderItems },
    { title: 'Returns', value: metrics.returnsOrders },
    { title: 'Fulfilled', value: metrics.fulfilledOrders },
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
