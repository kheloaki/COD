'use client'

import { useState, useMemo, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  TrendingUp,
  TrendingDown,
  MoreHorizontal,
  ArrowRight,
  Calendar,
  ChevronDown,
  ShoppingBag,
  Users,
  Radio,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Label,
} from 'recharts'
import { cn } from '@/lib/utils'
import { getTenantSelection } from '@/lib/tenant-client'
import { useCurrency } from '@/hooks/use-currency'

type DashboardMetrics = {
  totalOrders: number
  confirmedOrders: number
  deliveredOrders: number
  totalSales: number
  confirmationRate: number
  deliveryRate: number
  averageOrderValue: number
  uniqueCustomers: number
}

type DashboardChanges = {
  totalOrders: number
  confirmedOrders: number
  deliveredOrders: number
  confirmationRate: number
  deliveryRate: number
  totalSales: number
  averageOrderValue: number
  uniqueCustomers: number
}

type StatusBreakdown = {
  lead: number
  confirmed: number
  shipped: number
  delivered: number
  refused: number
  returned: number
}

type SeriesPoint = { name: string; value: number; orders: number }
type SourceRow = { source: string; count: number }
type RecentOrder = {
  id: string
  orderNumber: string
  createdAt: string
  status: string
  total: number
  source: string | null
  customerName: string
  productTitle: string
}

const DATE_RANGE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'month', label: 'This month' },
  { value: 'custom', label: 'Custom range' },
] as const

function getDateRangeLabel(value: string, customStart?: Date, customEnd?: Date): string {
  if (value === 'custom' && customStart && customEnd) {
    return `${customStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} – ${customEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
  }
  const opt = DATE_RANGE_OPTIONS.find((o) => o.value === value)
  return opt?.label ?? 'Last 30 days'
}

function getDateRangeDates(
  value: string,
  customStart?: string,
  customEnd?: string,
): { start: Date; end: Date } {
  const today = new Date()
  today.setHours(23, 59, 59, 999)

  switch (value) {
    case 'today': {
      const start = new Date()
      start.setHours(0, 0, 0, 0)
      return { start, end: new Date(today) }
    }
    case 'yesterday': {
      const start = new Date()
      start.setDate(start.getDate() - 1)
      start.setHours(0, 0, 0, 0)
      const end = new Date(start)
      end.setHours(23, 59, 59, 999)
      return { start, end }
    }
    case 'custom': {
      if (customStart && customEnd) {
        const start = new Date(customStart)
        start.setHours(0, 0, 0, 0)
        const end = new Date(customEnd)
        end.setHours(23, 59, 59, 999)
        return { start, end }
      }
      const start = new Date()
      start.setDate(start.getDate() - 7)
      start.setHours(0, 0, 0, 0)
      return { start, end: new Date(today) }
    }
    case '7d': {
      const start = new Date()
      start.setDate(start.getDate() - 7)
      start.setHours(0, 0, 0, 0)
      return { start, end: new Date(today) }
    }
    case '30d': {
      const start = new Date()
      start.setDate(start.getDate() - 30)
      start.setHours(0, 0, 0, 0)
      return { start, end: new Date(today) }
    }
    case '90d': {
      const start = new Date()
      start.setDate(start.getDate() - 90)
      start.setHours(0, 0, 0, 0)
      return { start, end: new Date(today) }
    }
    case 'month': {
      const start = new Date()
      start.setDate(1)
      start.setHours(0, 0, 0, 0)
      return { start, end: new Date(today) }
    }
    default: {
      const start = new Date()
      start.setDate(start.getDate() - 30)
      start.setHours(0, 0, 0, 0)
      return { start, end: new Date(today) }
    }
  }
}

function toYYYYMMDD(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function formatChange(value: number): string {
  return `${Math.abs(value).toFixed(1)}%`
}

function trendFromChange(value: number): 'up' | 'down' {
  return value >= 0 ? 'up' : 'down'
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    LEAD: 'Lead',
    CONFIRMED: 'Confirmed',
    SHIPPED: 'Shipped',
    DELIVERED: 'Delivered',
    REFUSED: 'Refused',
    RETURNED: 'Returned',
  }
  return map[status] || status
}

function statusClass(status: string): string {
  if (status === 'DELIVERED') return 'text-[#6FC88B] bg-[#EDFAF1]'
  if (status === 'CONFIRMED' || status === 'SHIPPED') return 'text-[#6F7AF8] bg-[#F0F2FF]'
  if (status === 'LEAD') return 'text-[#E47777] bg-[#FFF3F3]'
  return 'text-slate-600 bg-neutral-100'
}

const defaultCustomStart = toYYYYMMDD(
  (() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return d
  })(),
)
const defaultCustomEnd = toYYYYMMDD(new Date())

export function DashboardOverview() {
  const { formatCurrency } = useCurrency()
  const [timeFilter, setTimeFilter] = useState<'Daily' | 'Weekly' | 'Monthly'>('Daily')
  const [dateRange, setDateRange] = useState<string>('30d')
  const [dateRangeOpen, setDateRangeOpen] = useState(false)
  const [showCustomPanel, setShowCustomPanel] = useState(false)
  const [customStartDate, setCustomStartDate] = useState(defaultCustomStart)
  const [customEndDate, setCustomEndDate] = useState(defaultCustomEnd)
  const [customFromInput, setCustomFromInput] = useState(defaultCustomStart)
  const [customToInput, setCustomToInput] = useState(defaultCustomEnd)
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [changes, setChanges] = useState<DashboardChanges | null>(null)
  const [statusBreakdown, setStatusBreakdown] = useState<StatusBreakdown | null>(null)
  const [series, setSeries] = useState<SeriesPoint[]>([])
  const [bySource, setBySource] = useState<SourceRow[]>([])
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([])
  const [metricsLoading, setMetricsLoading] = useState(true)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)

  const { start, end } = useMemo(
    () => getDateRangeDates(dateRange, customStartDate, customEndDate),
    [dateRange, customStartDate, customEndDate],
  )
  const dateRangeLabel = getDateRangeLabel(dateRange, start, end)
  const dateRangeString = `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`

  const grain = timeFilter === 'Monthly' ? 'month' : timeFilter === 'Weekly' ? 'week' : 'day'

  const tenantParams = useCallback(() => {
    const params = new URLSearchParams({
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    })
    const sel = getTenantSelection()
    if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
    return params
  }, [start, end])

  const fetchMetrics = useCallback(async () => {
    setMetricsLoading(true)
    try {
      const res = await fetch(`/api/admin/dashboard/metrics?${tenantParams()}`)
      const data = await res.json()
      if (data.metrics) {
        setMetrics(data.metrics)
        setChanges(data.changes)
        setStatusBreakdown(data.statusBreakdown)
      }
    } catch (error) {
      console.error('Failed to fetch dashboard metrics:', error)
    } finally {
      setMetricsLoading(false)
    }
  }, [tenantParams])

  const fetchAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    try {
      const params = tenantParams()
      params.set('grain', grain)
      const res = await fetch(`/api/admin/dashboard/analytics?${params}`)
      const data = await res.json()
      setSeries(data.series || [])
      setBySource(data.bySource || [])
      setRecentOrders(data.recentOrders || [])
    } catch (error) {
      console.error('Failed to fetch dashboard analytics:', error)
      setSeries([])
      setBySource([])
      setRecentOrders([])
    } finally {
      setAnalyticsLoading(false)
    }
  }, [tenantParams, grain])

  useEffect(() => {
    fetchMetrics()
    fetchAnalytics()
    const onTenant = () => {
      fetchMetrics()
      fetchAnalytics()
    }
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [fetchMetrics, fetchAnalytics])

  const orderStatusData = useMemo(() => {
    if (!statusBreakdown) return []
    return [
      { name: 'Leads', value: statusBreakdown.lead, color: '#E47777' },
      {
        name: 'Confirmed',
        value: statusBreakdown.confirmed + statusBreakdown.shipped,
        color: '#6F7AF8',
      },
      { name: 'Delivered', value: statusBreakdown.delivered, color: '#6FC88B' },
      {
        name: 'Refused / Returned',
        value: statusBreakdown.refused + statusBreakdown.returned,
        color: '#94a3b8',
      },
    ].filter((item) => item.value > 0)
  }, [statusBreakdown])

  const orderStatusTotal = orderStatusData.reduce((acc, curr) => acc + curr.value, 0)

  const chartData = useMemo(
    () =>
      series.map((p) => ({
        name: p.name,
        value: p.value / 100,
        orders: p.orders,
      })),
    [series],
  )

  const yMax = useMemo(() => {
    const max = Math.max(0, ...chartData.map((d) => d.value))
    if (max <= 0) return 100
    return Math.ceil(max * 1.2)
  }, [chartData])

  const metricCards = useMemo(() => {
    if (!metrics || !changes) return []
    return [
      {
        title: 'Total Sales',
        value: formatCurrency(Math.round(metrics.totalSales * 100)),
        subtitle: 'Delivered orders',
        change: formatChange(changes.totalSales),
        trend: trendFromChange(changes.totalSales),
      },
      {
        title: 'Orders',
        value: metrics.totalOrders.toLocaleString(),
        subtitle: 'Total leads',
        change: formatChange(changes.totalOrders),
        trend: trendFromChange(changes.totalOrders),
      },
      {
        title: 'Confirmed',
        value: metrics.confirmedOrders.toLocaleString(),
        subtitle: `${metrics.confirmationRate.toFixed(1)}% taux confirmation`,
        change: formatChange(changes.confirmedOrders),
        trend: trendFromChange(changes.confirmedOrders),
      },
      {
        title: 'Delivered',
        value: metrics.deliveredOrders.toLocaleString(),
        subtitle: `${metrics.deliveryRate.toFixed(1)}% taux livraison`,
        change: formatChange(changes.deliveredOrders),
        trend: trendFromChange(changes.deliveredOrders),
      },
      {
        title: 'Average Order Value',
        value: formatCurrency(Math.round(metrics.averageOrderValue * 100)),
        subtitle: 'Per delivered order',
        change: formatChange(changes.averageOrderValue),
        trend: trendFromChange(changes.averageOrderValue),
      },
      {
        title: 'Unique Customers',
        value: metrics.uniqueCustomers.toLocaleString(),
        subtitle: 'Distinct customers with orders',
        change: formatChange(changes.uniqueCustomers),
        trend: trendFromChange(changes.uniqueCustomers),
      },
    ]
  }, [metrics, changes, formatCurrency])

  const applyCustomRange = () => {
    const from = customFromInput
    const to = customToInput
    if (from && to && new Date(from) <= new Date(to)) {
      setCustomStartDate(from)
      setCustomEndDate(to)
      setDateRange('custom')
      setDateRangeOpen(false)
      setShowCustomPanel(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-lg text-neutral-400 mt-1 font-medium">{dateRangeString}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              onClick={() => setDateRangeOpen((o) => !o)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-200 bg-white shadow-sm text-sm font-semibold text-slate-800 hover:bg-neutral-50 hover:border-neutral-300 transition-all"
            >
              <Calendar className="w-4 h-4 text-neutral-500" />
              <span>{dateRangeLabel}</span>
              <ChevronDown
                className={cn(
                  'w-4 h-4 text-neutral-400 transition-transform',
                  dateRangeOpen && 'rotate-180',
                )}
              />
            </button>
            {dateRangeOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  aria-hidden
                  onClick={() => {
                    setDateRangeOpen(false)
                    setShowCustomPanel(false)
                  }}
                />
                <div
                  className={cn(
                    'absolute right-0 top-full mt-1 z-20 rounded-xl border border-neutral-200 bg-white shadow-lg py-1 overflow-hidden',
                    showCustomPanel ? 'min-w-[240px]' : 'min-w-[180px]',
                  )}
                >
                  {DATE_RANGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => {
                        if (opt.value === 'custom') {
                          setShowCustomPanel(true)
                          setCustomFromInput(customStartDate)
                          setCustomToInput(customEndDate)
                        } else {
                          setDateRange(opt.value)
                          setDateRangeOpen(false)
                          setShowCustomPanel(false)
                        }
                      }}
                      className={cn(
                        'w-full text-left px-4 py-2.5 text-sm font-medium transition-colors',
                        dateRange === opt.value && opt.value !== 'custom'
                          ? 'bg-neutral-100 text-slate-800'
                          : 'text-neutral-600 hover:bg-neutral-50',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {showCustomPanel && (
                    <div className="border-t border-neutral-100 p-3 space-y-3 bg-neutral-50/50">
                      <div>
                        <label className="block text-xs font-bold text-neutral-500 mb-1">From</label>
                        <input
                          type="date"
                          value={customFromInput}
                          onChange={(e) => setCustomFromInput(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-neutral-500 mb-1">To</label>
                        <input
                          type="date"
                          value={customToInput}
                          onChange={(e) => setCustomToInput(e.target.value)}
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={applyCustomRange}
                        className="w-full rounded-xl bg-black hover:bg-neutral-800 text-white text-sm font-semibold py-2.5 transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {metricsLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-white p-8 rounded-[2rem] border border-neutral-100 shadow-sm animate-pulse"
            >
              <div className="h-6 w-32 bg-neutral-100 rounded mb-4" />
              <div className="h-12 w-24 bg-neutral-100 rounded mb-4" />
              <div className="h-4 w-40 bg-neutral-50 rounded" />
            </div>
          ))
        ) : (
          metricCards.map((metric) => (
            <div
              key={metric.title}
              className="bg-white p-8 rounded-[2rem] border border-neutral-100 shadow-sm hover:shadow-md transition-shadow duration-200"
            >
              <div className="flex flex-col gap-4">
                <span className="text-xl font-bold text-slate-800">{metric.title}</span>
                <h3 className="text-5xl font-extrabold text-slate-900 tracking-tight">
                  {metric.value}
                </h3>
                <p className="text-sm font-semibold text-neutral-500">{metric.subtitle}</p>
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      'flex items-center gap-1 text-sm font-bold',
                      metric.trend === 'up' ? 'text-emerald-500' : 'text-rose-500',
                    )}
                  >
                    {metric.trend === 'up' ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                    <span>
                      {metric.trend === 'up' ? '+' : '-'}
                      {metric.change}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-neutral-400">vs previous period</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Live COD summary cards (replaces fake page-view stats) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-8 rounded-[2rem] border border-neutral-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl bg-amber-50">
              <ShoppingBag className="w-6 h-6 text-amber-600" />
            </div>
            <span className="text-xl font-bold text-slate-800">Orders in period</span>
          </div>
          <h3 className="text-4xl font-extrabold text-slate-900 tracking-tight">
            {metricsLoading ? '—' : (metrics?.totalOrders ?? 0).toLocaleString()}
          </h3>
          <p className="text-sm font-medium text-neutral-400 mt-2">{dateRangeLabel}</p>
        </div>
        <div className="bg-white p-8 rounded-[2rem] border border-neutral-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl bg-amber-50">
              <Users className="w-6 h-6 text-amber-600" />
            </div>
            <span className="text-xl font-bold text-slate-800">Customers</span>
          </div>
          <h3 className="text-4xl font-extrabold text-slate-900 tracking-tight">
            {metricsLoading ? '—' : (metrics?.uniqueCustomers ?? 0).toLocaleString()}
          </h3>
          <p className="text-sm font-medium text-neutral-400 mt-2">{dateRangeLabel}</p>
        </div>
        <div className="bg-white p-8 rounded-[2rem] border border-neutral-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl bg-emerald-50">
              <Radio className="w-6 h-6 text-emerald-600" />
            </div>
            <span className="text-xl font-bold text-slate-800">Top sources</span>
          </div>
          <p className="text-sm font-medium text-neutral-400 mb-4">{dateRangeLabel}</p>
          {analyticsLoading ? (
            <p className="text-sm text-neutral-400">Loading…</p>
          ) : bySource.length === 0 ? (
            <p className="text-sm text-neutral-400">No orders in this period</p>
          ) : (
            <ul className="space-y-3">
              {bySource.slice(0, 5).map((row) => (
                <li key={row.source} className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800 truncate capitalize">
                    {row.source.replace(/_/g, ' ')}
                  </span>
                  <span className="text-sm font-bold text-slate-600 shrink-0">
                    {row.count.toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        <div className="xl:col-span-2">
          <div className="bg-white p-8 rounded-[2.5rem] border border-neutral-100 shadow-sm flex flex-col h-full">
            <div className="flex items-center justify-between mb-12">
              <div>
                <h3 className="text-2xl font-bold text-slate-800">Sales Analytics</h3>
                <p className="text-sm text-neutral-400 mt-1 font-medium">
                  Delivered revenue in selected period
                </p>
              </div>
              <div className="flex items-center gap-2 bg-neutral-50 p-1.5 rounded-2xl">
                {(['Daily', 'Weekly', 'Monthly'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setTimeFilter(filter)}
                    className={cn(
                      'px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors',
                      timeFilter === filter
                        ? 'bg-black text-white shadow-lg'
                        : 'text-neutral-500 hover:text-slate-800',
                    )}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 w-full min-h-[400px] overflow-visible pb-2">
              {analyticsLoading ? (
                <div className="flex h-full items-center justify-center text-neutral-400 font-medium">
                  Loading chart…
                </div>
              ) : chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-neutral-400 font-medium">
                  No sales data in this period
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 28 }}
                  >
                    <defs>
                      <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FDE68A" />
                        <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.8} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="0" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 500 }}
                      tickMargin={12}
                      height={40}
                      interval="preserveStartEnd"
                      minTickGap={8}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 500 }}
                      domain={[0, yMax]}
                      width={48}
                      tickMargin={8}
                    />
                    <Tooltip
                      cursor={{ fill: '#f8fafc', radius: 12 }}
                      contentStyle={{
                        borderRadius: '16px',
                        border: 'none',
                        boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                      }}
                      formatter={(value, _name, item) => [
                        formatCurrency(
                          Math.round(Number(value ?? 0) * 100),
                        ),
                        `Orders: ${(item?.payload as { orders?: number } | undefined)?.orders ?? 0}`,
                      ]}
                    />
                    <Bar
                      dataKey="value"
                      fill="url(#barGradient)"
                      radius={[8, 8, 8, 8]}
                      barSize={40}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="bg-white p-8 rounded-[2.5rem] border border-neutral-100 shadow-sm flex flex-col h-full relative">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-bold text-slate-800">Order Status</h3>
            </div>

            <div className="flex-1 w-full min-h-[300px] relative">
              {orderStatusData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={orderStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={85}
                      outerRadius={115}
                      paddingAngle={5}
                      startAngle={210}
                      endAngle={-30}
                      dataKey="value"
                      stroke="none"
                    >
                      {orderStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                      <Label
                        content={({ viewBox }) => {
                          const { cx, cy } = viewBox as { cx: number; cy: number }
                          return (
                            <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central">
                              <tspan
                                x={cx}
                                y={cy - 5}
                                className="text-4xl font-extrabold fill-slate-800"
                              >
                                {orderStatusTotal}
                              </tspan>
                              <tspan
                                x={cx}
                                y={cy + 25}
                                className="text-lg font-semibold fill-slate-400"
                              >
                                Orders
                              </tspan>
                            </text>
                          )
                        }}
                      />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-neutral-400 font-medium">
                  No orders in this period
                </div>
              )}

              {orderStatusData.length > 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-[145px] h-[145px] rounded-full border-[10px] border-dashed border-neutral-100 opacity-50" />
                </div>
              )}
            </div>

            <div className="space-y-4 mt-8">
              {orderStatusData.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: item.color }} />
                    <span className="text-base font-semibold text-neutral-500">{item.name}</span>
                  </div>
                  <span className="text-xl font-bold text-slate-800">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="pb-10 mt-10">
        <div className="bg-white p-10 rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-3xl font-bold text-slate-800">Recent Orders</h3>
              <p className="text-lg text-neutral-400 mt-2 font-medium">
                Latest orders in the selected period.
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="flex items-center gap-2 px-6 py-3 bg-neutral-50 hover:bg-neutral-100 rounded-full text-base font-bold text-slate-700 transition-all border border-neutral-100 group"
            >
              <span>View All</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-100">
                  <th className="pb-6 text-base font-bold text-neutral-400">Order</th>
                  <th className="pb-6 text-base font-bold text-neutral-400">Customer</th>
                  <th className="pb-6 text-base font-bold text-neutral-400">Product</th>
                  <th className="pb-6 text-base font-bold text-neutral-400">Date</th>
                  <th className="pb-6 text-base font-bold text-neutral-400">Source</th>
                  <th className="pb-6 text-base font-bold text-neutral-400">Amount</th>
                  <th className="pb-6 text-base font-bold text-neutral-400 text-center">Status</th>
                  <th className="pb-6 text-base font-bold text-neutral-400 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
                {analyticsLoading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-neutral-400 font-medium">
                      Loading orders…
                    </td>
                  </tr>
                ) : recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-neutral-400 font-medium">
                      No orders in this period
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="group hover:bg-neutral-50/50 transition-colors">
                      <td className="py-6 text-lg font-bold text-slate-700">
                        #{order.orderNumber}
                      </td>
                      <td className="py-6 text-lg font-bold text-slate-800">
                        {order.customerName}
                      </td>
                      <td className="py-6 text-lg font-bold text-slate-800">
                        {order.productTitle}
                      </td>
                      <td className="py-6 text-lg font-bold text-slate-500">
                        {new Date(order.createdAt).toLocaleDateString('en-US', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-6 text-lg font-bold text-slate-500 capitalize">
                        {order.source ? order.source.replace(/_/g, ' ') : '—'}
                      </td>
                      <td className="py-6 text-lg font-extrabold text-slate-800">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="py-6">
                        <div className="flex justify-center">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold',
                              statusClass(order.status),
                            )}
                          >
                            {statusLabel(order.status)}
                          </span>
                        </div>
                      </td>
                      <td className="py-6 text-right">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="inline-flex p-3 hover:bg-white rounded-xl transition-all hover:shadow-sm border border-transparent hover:border-neutral-100"
                        >
                          <MoreHorizontal className="w-6 h-6 text-neutral-300" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  )
}
