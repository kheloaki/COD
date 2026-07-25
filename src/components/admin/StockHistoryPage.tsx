'use client'

import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getTenantSelection } from '@/lib/tenant-client'
import { Clock, History, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

type InventoryHistoryEntry = {
  id: string
  productId: string
  variantId: string | null
  warehouseId: string | null
  action: 'ADD' | 'REMOVE' | 'ADJUST' | 'TRANSFER'
  quantity: number
  previousQty: number
  newQty: number
  notes: string | null
  userId: string | null
  createdAt: string
  product: {
    id: string
    title: string
    slug: string
  }
  warehouse: {
    id: string
    name: string
    city: string
    country: string
  } | null
}

type ApiResponse = {
  history: InventoryHistoryEntry[]
  total: number
  page: number
  pageSize: number
}

export function StockHistoryPage({ embedded = false }: { embedded?: boolean }) {
  const [entries, setEntries] = useState<InventoryHistoryEntry[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [searchDraft, setSearchDraft] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const totalPages = useMemo(() => {
    if (total === 0) return 1
    return Math.max(1, Math.ceil(total / pageSize))
  }, [total, pageSize])

  const loadHistory = async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      if (search) params.append('search', search)
      if (fromDate) params.append('from', fromDate)
      if (toDate) params.append('to', toDate)
      params.append('page', String(page))
      params.append('pageSize', String(pageSize))

      const res = await fetch(`/api/admin/stock/history?${params}`)
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as Partial<ApiResponse> & { error?: string }
        throw new Error(data.error || 'Failed to load stock history')
      }
      const data = (await res.json()) as ApiResponse
      setEntries(data.history)
      setTotal(data.total)
      setError(null)
    } catch (err: any) {
      console.error('Failed to fetch stock history:', err)
      setError(err.message || 'Failed to fetch stock history')
      setEntries([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }

  // Initial load and when filters change
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadHistory()
    }, 250)
    return () => clearTimeout(timeoutId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, fromDate, toDate, page, pageSize])

  // Sync draft search to committed search with debounce
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setPage(1)
      setSearch(searchDraft.trim())
    }, 300)
    return () => clearTimeout(timeoutId)
  }, [searchDraft])

  const handleResetFilters = () => {
    setSearchDraft('')
    setSearch('')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  const formatDateTime = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatBadge = (entry: InventoryHistoryEntry) => {
    const sign = entry.quantity > 0 ? '+' : ''
    return `${sign}${entry.quantity}`
  }

  const actionLabel = (entry: InventoryHistoryEntry) => {
    switch (entry.action) {
      case 'ADD':
        return 'Stock added'
      case 'REMOVE':
        return 'Stock removed'
      case 'ADJUST':
        return 'Stock adjusted'
      case 'TRANSFER':
        return 'Stock transfer'
      default:
        return entry.action
    }
  }

  const currentRangeLabel = () => {
    if (!total) return 'No results'
    const start = (page - 1) * pageSize + 1
    const end = Math.min(total, page * pageSize)
    return `Results ${start}-${end} of ${total}`
  }

  return (
    <div className={embedded ? 'space-y-6' : 'space-y-8'}>
      {!embedded && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
              <History className="h-6 w-6 text-amber-600" />
              Stock history
            </h1>
            <p className="text-sm md:text-base text-neutral-500 mt-1 max-w-2xl">
              Timeline of all stock movements across products and warehouses. Use the search and date filters to inspect
              specific adjustments.
            </p>
          </div>
        </div>
      )}

      <Card className="border border-neutral-100 shadow-sm rounded-2xl">
        <CardContent className="p-4 md:p-5 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                placeholder="Search by product, slug, or note..."
                value={searchDraft}
                onChange={(e) => {
                  setPage(1)
                  setSearchDraft(e.target.value)
                }}
                className="pl-9"
              />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-neutral-500">From</label>
                <Input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setPage(1)
                    setFromDate(e.target.value)
                  }}
                  className="w-[150px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-neutral-500">To</label>
                <Input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setPage(1)
                    setToDate(e.target.value)
                  }}
                  className="w-[150px]"
                />
              </div>
              <Button variant="outline" size="sm" onClick={handleResetFilters} className="whitespace-nowrap">
                Reset
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1 border-t border-neutral-100 mt-2">
            <p className="text-xs text-neutral-500 flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {currentRangeLabel()}
            </p>
            <div className="flex items-center gap-3">
              <span className="text-xs text-neutral-500">Per page</span>
              <Select
                value={String(pageSize)}
                onValueChange={(value) => {
                  setPage(1)
                  setPageSize(parseInt(value, 10))
                }}
              >
                <SelectTrigger className="h-8 w-[72px] rounded-lg border-neutral-200 bg-neutral-50 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 20, 50].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-red-100 bg-red-50/60">
          <CardContent className="py-6 text-center">
            <p className="text-red-700 font-medium mb-1">Error loading stock history</p>
            <p className="text-sm text-red-600 mb-3">{error}</p>
            <Button variant="outline" size="sm" onClick={loadHistory}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {!error && (
        <Card className="border border-neutral-100 shadow-sm rounded-2xl overflow-hidden">
          {loading && entries.length === 0 ? (
            <CardContent className="py-12 text-center text-neutral-500 text-sm">Loading history...</CardContent>
          ) : entries.length === 0 ? (
            <CardContent className="py-12 text-center text-neutral-500 text-sm">
              No stock movements found for the selected filters.
            </CardContent>
          ) : (
            <div className="divide-y divide-neutral-100">
              {entries.map((entry) => {
                const isPositive = entry.quantity > 0
                const warehouseLabel = entry.warehouse
                  ? `${entry.warehouse.name} – ${entry.warehouse.city}, ${entry.warehouse.country}`
                  : 'General stock'
                return (
                  <div key={entry.id} className="px-4 py-3 md:px-5 md:py-4 hover:bg-neutral-50/70 transition-colors">
                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900 text-sm md:text-base line-clamp-1">
                            {entry.product.title}
                          </p>
                          <span className="text-xs text-neutral-400">/{entry.product.slug}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                          <span>{formatDateTime(entry.createdAt)}</span>
                          <span className="inline-flex h-4 w-[1px] bg-neutral-200" />
                          <span>{actionLabel(entry)}</span>
                          <span className="inline-flex h-4 w-[1px] bg-neutral-200" />
                          <span>{warehouseLabel}</span>
                          {entry.notes && (
                            <>
                              <span className="inline-flex h-4 w-[1px] bg-neutral-200" />
                              <span className="line-clamp-1">{entry.notes}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-start md:items-end gap-1">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold',
                            isPositive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                              : 'bg-rose-50 text-rose-700 border border-rose-100',
                          )}
                        >
                          {formatBadge(entry)}
                        </span>
                        <span className="text-xs text-neutral-500">
                          {entry.previousQty} → {entry.newQty}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}

      {!error && total > 0 && (
        <div className="flex items-center justify-between gap-3 text-xs text-neutral-500">
          <span>{currentRangeLabel()}</span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 px-3 rounded-lg"
            >
              Prev
            </Button>
            <span>
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-3 rounded-lg"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

