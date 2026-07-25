'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { buildTenantQuery, getTenantSelection } from '@/lib/tenant-client'
import { useCurrency } from '@/hooks/use-currency'

interface Metrics {
  totalLeads: number
  totalDelivered: number
  totalOrders: number
  successRate: number
  revenue: number
}

export function DashboardMetrics() {
  const { formatCurrency } = useCurrency()
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = () => {
      setLoading(true)
      const q = buildTenantQuery(getTenantSelection())
      fetch(`/api/admin/dashboard/weekly${q}`)
      .then(res => res.json())
      .then(data => {
        setMetrics(data.metrics)
        setLoading(false)
      })
      .catch(err => {
        console.error('Failed to fetch metrics:', err)
        setLoading(false)
      })
    }

    load()
    const onTenant = () => load()
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [])

  if (loading) {
    return <div>Loading metrics...</div>
  }

  if (!metrics) {
    return <div>Failed to load metrics</div>
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{metrics.totalLeads}</div>
          <p className="text-xs text-muted-foreground">Last 7 days</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Delivered</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{metrics.totalDelivered}</div>
          <p className="text-xs text-muted-foreground">Last 7 days</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{metrics.successRate.toFixed(1)}%</div>
          <p className="text-xs text-muted-foreground">Delivered / Total</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Revenue</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatCurrency(Math.round(metrics.revenue * 100))}</div>
          <p className="text-xs text-muted-foreground">From delivered orders</p>
        </CardContent>
      </Card>
    </div>
  )
}

