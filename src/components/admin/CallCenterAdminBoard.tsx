'use client'

import { useMemo, useState } from 'react'
import {
  Phone,
  MessageCircle,
  Eye,
  Filter,
  Users,
  MapPin,
  Loader2,
  ArrowLeft,
  Store,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCurrency, currencySettingsFromTenant } from '@/lib/admin-currency'
import {
  CALL_CENTER_FILTERS,
  type CallCenterFilterKey,
  countByCallCenterFilter,
  matchesCallCenterAgent,
  matchesCallCenterFilter,
  agentInitials,
  getStatusBadgeLabel,
  getCallCenterBucket,
} from '@/lib/call-center-filters'

export type CallCenterAgent = {
  userId: string
  clerkId: string
  firstName: string | null
  lastName: string | null
  email: string | null
}

export type CallCenterBoardOrder = {
  id: string
  orderNumber: string
  status: string
  total: number
  createdAt: string
  source: string | null
  callbackTime: string | null
  notes: string | null
  statusNotes: Record<string, string> | null
  tenantId?: string
  tenant?: {
    name: string
    slug: string
    currency?: string | null
    currencySymbol?: string | null
    currencyPosition?: string | null
  } | null
  customer: {
    fullName: string
    phone: string
    city: string | null
    address1: string
    address2: string | null
  }
  warehouse?: { name: string } | null
  items?: Array<{
    quantity: number
    product: { title: string }
  }>
}

type Props = {
  orders: CallCenterBoardOrder[]
  agents: CallCenterAgent[]
  loading: boolean
  onOpenOrder: (id: string, orderNumber: string) => void
}

const BUCKET_BADGE: Partial<Record<CallCenterFilterKey, string>> = {
  rdv: 'bg-emerald-100 text-emerald-800',
  ready: 'bg-violet-100 text-violet-800',
  confirmed: 'bg-sky-100 text-sky-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  not_answered: 'bg-amber-100 text-amber-800',
  canceled: 'bg-rose-100 text-rose-800',
  return: 'bg-rose-100 text-rose-800',
  new: 'bg-slate-100 text-slate-700',
  processing: 'bg-amber-100 text-amber-800',
}

function getOrderStoreName(
  order: CallCenterBoardOrder,
  storeNames: Map<string, string>
): string | null {
  if (order.tenant?.name) return order.tenant.name
  const key = order.tenantId || order.tenant?.slug
  if (key && storeNames.has(key)) return storeNames.get(key)!
  return null
}

export function CallCenterAdminBoard({
  orders,
  agents,
  loading,
  onOpenOrder,
}: Props) {
  const [selectedAgent, setSelectedAgent] = useState<string>('all')
  const [selectedStore, setSelectedStore] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<CallCenterFilterKey>('all')

  const stores = useMemo(() => {
    const map = new Map<string, { id: string; name: string; slug: string }>()
    for (const order of orders) {
      const id = order.tenantId || order.tenant?.slug
      if (!id || !order.tenant?.name) continue
      if (!map.has(id)) {
        map.set(id, {
          id,
          name: order.tenant.name,
          slug: order.tenant.slug,
        })
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [orders])

  const storeFiltered = useMemo(() => {
    if (selectedStore === 'all') return orders
    return orders.filter(
      (o) => o.tenantId === selectedStore || o.tenant?.slug === selectedStore
    )
  }, [orders, selectedStore])

  const agentFiltered = useMemo(
    () => storeFiltered.filter((o) => matchesCallCenterAgent(o, selectedAgent)),
    [storeFiltered, selectedAgent]
  )

  const storeNames = useMemo(() => {
    const map = new Map<string, string>()
    for (const store of stores) {
      map.set(store.id, store.name)
      map.set(store.slug, store.name)
    }
    return map
  }, [stores])

  const counts = useMemo(() => countByCallCenterFilter(agentFiltered), [agentFiltered])

  const visibleOrders = useMemo(
    () => agentFiltered.filter((o) => matchesCallCenterFilter(o, statusFilter)),
    [agentFiltered, statusFilter]
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-100">
      {/* Agent row */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
            aria-label="Filter"
          >
            <Filter className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedAgent('all')}
            className={cn(
              'flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors',
              selectedAgent === 'all'
                ? 'border-[#1a56a8] bg-[#1a56a8] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            <Users className="h-4 w-4" />
            All
          </button>
          {agents.map((agent) => {
            const initials = agentInitials(agent.firstName, agent.lastName, agent.email)
            const label = [agent.firstName, agent.lastName].filter(Boolean).join(' ') || agent.email || initials
            return (
              <button
                key={agent.userId}
                type="button"
                title={label}
                onClick={() => setSelectedAgent(agent.userId)}
                className={cn(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors',
                  selectedAgent === agent.userId
                    ? 'border-[#1a56a8] bg-[#1a56a8] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                )}
              >
                {initials}
              </button>
            )
          })}
        </div>
      </div>

      {/* Store row — shown when orders span multiple tenants */}
      {stores.length > 1 && (
        <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 sm:px-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedStore('all')}
              className={cn(
                'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors sm:text-sm',
                selectedStore === 'all'
                  ? 'border-[#1a56a8] bg-[#1a56a8] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              <Store className="h-3.5 w-3.5" />
              All stores
            </button>
            {stores.map((store) => (
              <button
                key={store.id}
                type="button"
                onClick={() => setSelectedStore(store.id)}
                className={cn(
                  'flex h-9 shrink-0 items-center rounded-full border px-3 text-xs font-semibold transition-colors sm:text-sm',
                  selectedStore === store.id
                    ? 'border-[#1a56a8] bg-[#1a56a8] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                {store.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Status pills */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 sm:px-4">
        <div className="flex flex-wrap gap-2">
          {CALL_CENTER_FILTERS.map((f) => {
            const count = counts[f.key]
            const active = statusFilter === f.key
            const hasRdvDot = f.key === 'rdv' && count > 0 && !active
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={cn(
                  'relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm',
                  active ? f.activeClass : f.idleClass
                )}
              >
                {f.label}
                <span
                  className={cn(
                    'min-w-[1.25rem] rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold sm:text-xs',
                    active ? 'bg-white/20 text-inherit' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {count}
                </span>
                {hasRdvDot && (
                  <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Cards grid */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center text-slate-500">
            <p className="font-medium">No orders match these filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                storeName={getOrderStoreName(order, storeNames)}
                onOpen={() => onOpenOrder(order.id, order.orderNumber)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function OrderCard({
  order,
  storeName,
  onOpen,
}: {
  order: CallCenterBoardOrder
  storeName: string | null
  onOpen: () => void
}) {
  const orderCurrency = currencySettingsFromTenant(order.tenant)
  const formattedTotal = formatCurrency(order.total, orderCurrency)
  const sn = order.statusNotes || {}
  const bucket = getCallCenterBucket(order)
  const badgeLabel = getStatusBadgeLabel(order)
  const badgeClass = BUCKET_BADGE[bucket] ?? 'bg-slate-100 text-slate-700'
  const address = [order.customer.address1, order.customer.address2, order.customer.city]
    .filter(Boolean)
    .join(', ')
  const phoneDigits = order.customer.phone.replace(/\D/g, '')
  const items = order.items ?? []
  const processedBy = sn.processed_by_name || sn.agent_name || '—'
  const createdBy = sn.created_by_name || '—'

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      {storeName && (
        <div className="flex items-center gap-1.5 bg-indigo-600 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white">
          <Store className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{storeName}</span>
        </div>
      )}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold text-[#1a56a8]">{order.orderNumber}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <a
            href={`tel:${order.customer.phone}`}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-[#1a56a8]"
            aria-label="Call"
            onClick={(e) => e.stopPropagation()}
          >
            <Phone className="h-4 w-4" />
          </a>
          <a
            href={`https://wa.me/${phoneDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-600"
            aria-label="WhatsApp"
            onClick={(e) => e.stopPropagation()}
          >
            <MessageCircle className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onOpen}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-[#1a56a8]"
            aria-label="Open order"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 px-4 py-3 text-sm">
        <p className="font-semibold text-slate-900">{order.customer.fullName}</p>
        <p className="text-slate-600">{order.customer.phone}</p>
        {storeName && (
          <p className="text-xs text-slate-500">
            Store: <span className="font-semibold text-indigo-700">{storeName}</span>
          </p>
        )}
        {order.source && (
          <p className="text-xs text-slate-500">
            Source: <span className="font-medium capitalize">{order.source}</span>
          </p>
        )}
        {address && (
          <p className="flex items-start gap-1.5 text-xs text-slate-500">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="line-clamp-2">{address}</span>
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {order.warehouse?.name && (
            <span className="rounded bg-sky-50 px-2 py-0.5 font-medium text-sky-800">
              {order.warehouse.name}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs text-slate-500">
          <span>Created by</span>
          <span className="truncate font-medium text-slate-700">{createdBy}</span>
          <span>Processed by</span>
          <span className="truncate font-medium text-slate-700">{processedBy}</span>
          {order.callbackTime && (
            <>
              <span>Callback</span>
              <span className="font-medium text-slate-700">
                {new Date(order.callbackTime).toLocaleString()}
              </span>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="mt-2 overflow-hidden rounded-lg border border-slate-100">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-left text-slate-500">
                  <th className="px-2 py-1.5 font-semibold">Product</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Qty</th>
                </tr>
              </thead>
              <tbody>
                {items.slice(0, 3).map((item, i) => (
                  <tr key={i} className="border-t border-slate-50">
                    <td className="max-w-[140px] truncate px-2 py-1.5 text-slate-800">
                      {item.product.title}
                    </td>
                    <td className="px-2 py-1.5 text-right font-medium text-slate-800">
                      {item.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-auto border-t border-slate-100 px-4 py-3">
        <div className="flex items-end justify-between gap-2">
          <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', badgeClass)}>
            {badgeLabel}
          </span>
          <div className="text-right">
            <p className="text-lg font-bold text-slate-900">{formattedTotal}</p>
            <p className="text-[10px] text-slate-400">
              {items.length} line{items.length !== 1 ? 's' : ''} ·{' '}
              {new Date(order.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
        >
          <Eye className="h-4 w-4" />
          More
        </button>
      </div>
    </article>
  )
}

export function CallCenterAdminBackBar({ onBack }: { onBack: () => void }) {
  return (
    <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-2 sm:px-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to board
      </button>
    </div>
  )
}
