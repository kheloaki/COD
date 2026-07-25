'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Country, City } from 'country-state-city'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Calendar } from '@/components/ui/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Loader2,
  Users,
  Mail,
  MessageCircle,
  Phone,
  Clock,
  History,
  ShoppingBag,
  ImageIcon,
  PackagePlus,
  RefreshCw,
  ChevronDownIcon,
} from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { useCurrency } from '@/hooks/use-currency'
import { getTenantSelection } from '@/lib/tenant-client'
import { formatCurrency as fmtMoney, currencySettingsFromTenant } from '@/lib/admin-currency'
import { cn } from '@/lib/utils'
import {
  CallCenterAdminBoard,
  CallCenterAdminBackBar,
  type CallCenterAgent,
  type CallCenterBoardOrder,
} from '@/components/admin/CallCenterAdminBoard'

const COUNTRY_OPTIONS = Country.getAllCountries()
  .map((c) => ({
    value: c.isoCode,
    label: `${c.name} (${c.isoCode})`,
  }))
  .sort((a, b) => a.label.localeCompare(b.label))

function resolveCountryIso(stored: string | undefined): string {
  if (!stored?.trim()) return ''
  const t = stored.trim()
  if (t.length === 2) return t.toUpperCase()
  const c = Country.getAllCountries().find(
    (x) => x.name.toLowerCase() === t.toLowerCase()
  )
  return c?.isoCode || ''
}

type Me = {
  role: string
  department: string | null
  callCenterScope: string | null
}

type OrderRow = CallCenterBoardOrder

interface FullOrder {
  id: string
  tenantId: string
  orderNumber: string
  status: string
  total: number
  subtotal: number
  deliveryFee: number
  createdAt: string
  callbackTime: string | null
  notes: string | null
  statusNotes: Record<string, string> | null
  customer: {
    id: string
    fullName: string
    phone: string
    city: string | null
    address1: string
    address2: string | null
    notes: string | null
  }
  items: Array<{
    id: string
    quantity: number
    priceInt: number
    subtotal: number
    product: {
      id: string
      title: string
      minPriceInt: number | null
      imageUrl?: string | null
      media: { url: string; alt: string | null }[]
    }
    variant: {
      id: string
      name: string
      sku: string | null
      optionValues: unknown
      media: { url: string; alt: string | null }[]
    } | null
  }>
  tenant: {
    name: string
    currency: string
    currencySymbol: string | null
    currencyPosition: string
  }
}

function itemImageUrl(item: FullOrder['items'][0]): string | null {
  const vm = item.variant?.media?.[0]?.url
  const pm = item.product?.media?.[0]?.url
  const fallback = item.product?.imageUrl
  return vm || pm || fallback || null
}

function formatVariantOptionValues(
  optionValues: unknown
): string | null {
  if (!optionValues) return null

  // Sometimes JSON can come as a stringified object
  if (typeof optionValues === 'string') {
    try {
      return formatVariantOptionValues(JSON.parse(optionValues))
    } catch {
      const s = optionValues.trim()
      return s ? s : null
    }
  }

  const toLabel = (v: unknown): string[] => {
    if (v == null) return []
    if (typeof v === 'string') {
      const s = v.trim()
      return s ? [s] : []
    }
    if (typeof v === 'number' || typeof v === 'boolean') return [String(v)]
    if (Array.isArray(v)) return v.flatMap(toLabel)
    if (typeof v === 'object') return Object.values(v as Record<string, unknown>).flatMap(toLabel)
    return []
  }

  const values =
    typeof optionValues === 'object' || Array.isArray(optionValues)
      ? toLabel(optionValues)
      : []

  const filtered = values.filter((s) => s && s.trim())
  if (!filtered.length) return null
  return filtered.join(' / ')
}

interface Warehouse {
  id: string
  name: string
  city: string
}

function tenantFmt(order: FullOrder) {
  return currencySettingsFromTenant(order.tenant)
}

export type ProductPickRow = {
  key: string
  productId: string
  variantId: string | null
  label: string
  priceInt: number
  imageUrl: string | null
}

function ProductSearchDialog({
  open,
  onOpenChange,
  tenantId,
  title,
  onPick,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  tenantId: string
  title: string
  onPick: (row: ProductPickRow) => void
}) {
  const [q, setQ] = useState('')
  const [products, setProducts] = useState<
    {
      id: string
      title: string
      priceInt: number
      imageUrl?: string | null
      media?: { url: string }[]
      images?: string[]
      variants: {
        id: string
        name: string
        sku: string | null
        priceInt: number
        media?: { url: string }[]
      }[]
    }[]
  >([])
  const [loading, setLoading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setQ('')
      setProducts([])
      setPreviewUrl(null)
      return
    }
    const t = setTimeout(() => {
      setLoading(true)
      fetch(
        `/api/admin/products?tenantId=${encodeURIComponent(tenantId)}&search=${encodeURIComponent(q)}&limit=60`
      )
        .then((r) => r.json())
        .then((d) => setProducts(d.products || []))
        .catch(() => setProducts([]))
        .finally(() => setLoading(false))
    }, 200)
    return () => clearTimeout(t)
  }, [open, tenantId, q])

  const rows = useMemo((): ProductPickRow[] => {
    const out: ProductPickRow[] = []
    for (const p of products) {
      const productImage =
        p.media?.[0]?.url || p.images?.[0] || p.imageUrl || null
      const vars = p.variants || []
      if (vars.length === 0) {
        out.push({
          key: p.id,
          productId: p.id,
          variantId: null,
          label: p.title,
          priceInt: p.priceInt,
          imageUrl: productImage,
        })
      } else {
        for (const v of vars) {
          out.push({
            key: `${p.id}-${v.id}`,
            productId: p.id,
            variantId: v.id,
            label: `${p.title} · ${v.sku || v.name}`,
            priceInt: v.priceInt,
            imageUrl: v.media?.[0]?.url || productImage,
          })
        }
      }
    }
    return out
  }, [products])

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[85vh] max-w-lg flex-col gap-3 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Search product name or SKU…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-10"
          />
          <div className="max-h-[min(50vh,400px)] min-h-[200px] overflow-y-auto rounded-md border border-slate-200 bg-white">
            {loading ? (
              <div className="flex justify-center py-14">
                <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
              </div>
            ) : rows.length === 0 ? (
              <p className="text-muted-foreground py-10 text-center text-sm">
                No products. Type to search.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <li key={row.key}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-sky-50"
                      onClick={() => {
                        onPick(row)
                        onOpenChange(false)
                      }}
                    >
                      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                        {row.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={row.imageUrl}
                            alt=""
                            className="h-full w-full object-cover"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPreviewUrl(row.imageUrl)
                            }}
                          />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-slate-300" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-900">
                          {row.label}
                        </span>
                        <span className="text-slate-500">
                          {(row.priceInt / 100).toFixed(2)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!previewUrl}
        onOpenChange={(v) => !v && setPreviewUrl(null)}
      >
        <DialogContent className="max-w-md p-2 sm:max-w-lg">
          <DialogHeader className="sr-only">
            <DialogTitle>Variant image</DialogTitle>
          </DialogHeader>
          {previewUrl ? (
            <div className="relative aspect-square w-full overflow-hidden rounded-md bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Variant"
                className="h-full w-full object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

export function CallCenterPageContent() {
  const router = useRouter()
  const { formatCurrency } = useCurrency()
  const [me, setMe] = useState<Me | null>(null)
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [searchPhone, setSearchPhone] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [fullOrder, setFullOrder] = useState<FullOrder | null>(null)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [activeTab, setActiveTab] = useState<'to_confirm' | 'follow_up'>('to_confirm')
  const [saving, setSaving] = useState(false)
  const [savingFeedback, setSavingFeedback] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [agents, setAgents] = useState<CallCenterAgent[]>([])
  const [adminDetailMode, setAdminDetailMode] = useState(false)

  const isAdmin = me !== null && me.role !== 'AGENT'

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    city: '',
    address: '',
  })
  const [countryIso, setCountryIso] = useState('')

  const [lineEdits, setLineEdits] = useState<
    Record<string, { quantity: number; priceInt: number }>
  >({})
  const [savingLine, setSavingLine] = useState<string | null>(null)
  const [deliveryFeeMajor, setDeliveryFeeMajor] = useState('0')
  const [savingDeliveryFee, setSavingDeliveryFee] = useState(false)

  const [feedbackComment, setFeedbackComment] = useState('')
  const [sellType, setSellType] = useState<
    'default' | 'down_sell' | 'up_sell' | 'cross_sell'
  >('default')
  const [feedbackProductId, setFeedbackProductId] = useState('')
  const [feedbackProductTitle, setFeedbackProductTitle] = useState('')

  const [histOpen, setHistOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [callbackOpen, setCallbackOpen] = useState(false)
  const [callbackDate, setCallbackDate] = useState<Date | null>(null)
  const [warehouseId, setWarehouseId] = useState('')
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [productPickerOpen, setProductPickerOpen] = useState(false)
  const [productPickerTitle, setProductPickerTitle] = useState('')
  const [productPickerPurpose, setProductPickerPurpose] = useState<
    'feedback' | 'add' | 'swap'
  >('feedback')
  const [swapItemId, setSwapItemId] = useState<string | null>(null)
  const [lineImagePreview, setLineImagePreview] = useState<string | null>(null)

  const canConfirm =
    me?.role !== 'AGENT' ||
    me?.callCenterScope === 'CONFIRM_AND_FOLLOW_UP_ALL' ||
    me?.callCenterScope === 'CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY'

  const cityOptions = useMemo(() => {
    if (!countryIso) return []
    const cities = City.getCitiesOfCountry(countryIso) ?? []
    return cities.map((c) => ({
      value: c.name,
      label: c.name,
    }))
  }, [countryIso])

  useEffect(() => {
    fetch('/api/admin/me')
      .then((r) => r.json())
      .then((data) => {
        const u = data.user
        if (!u) {
          router.replace('/admin/dashboard')
          return
        }
        if (u.role === 'AGENT' && u.department !== 'CALL_CENTER') {
          router.replace('/admin/dashboard')
          return
        }
        setMe(u)
      })
      .catch(() => router.replace('/admin/dashboard'))
  }, [router])

  const fetchList = useCallback(() => {
    if (!me) return
    const params = new URLSearchParams({
      page: '1',
      limit: isAdmin ? '500' : '100',
      department: 'call_center',
    })
    const sel = getTenantSelection()
    if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
    if (!isAdmin && me.callCenterScope === 'CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY') {
      if (activeTab === 'to_confirm') params.append('view', 'to_confirm')
      else if (activeTab === 'follow_up') params.append('view', 'follow_up')
    }
    setLoadingList(true)
    fetch(`/api/admin/orders?${params}`)
      .then((r) => r.json())
      .then((data) => setOrders(data.orders || []))
      .catch(() => setOrders([]))
      .finally(() => setLoadingList(false))
  }, [me, activeTab, isAdmin])

  useEffect(() => {
    fetchList()
  }, [fetchList])

  useEffect(() => {
    if (!isAdmin) return
    const loadAgents = () => {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      fetch(`/api/admin/call-center/agents?${params}`)
        .then((r) => r.json())
        .then((data) => setAgents(data.agents || []))
        .catch(() => setAgents([]))
    }
    loadAgents()
    window.addEventListener('cg-tenant-changed', loadAgents)
    return () => window.removeEventListener('cg-tenant-changed', loadAgents)
  }, [isAdmin, me])

  const filteredOrders = useMemo(() => {
    const q = searchPhone.trim().replace(/\s/g, '')
    if (!q) return orders
    return orders.filter((o) =>
      (o.customer?.phone || '').replace(/\s/g, '').includes(q)
    )
  }, [orders, searchPhone])

  const loadOrder = useCallback((id: string, fallbackOrderNumber?: string) => {
    setLoadingDetail(true)
    setSelectedId(id)
    const fetchOrder = async (ref: string) => {
      const r = await fetch(`/api/admin/orders/${encodeURIComponent(ref)}`)
      const data = await r.json().catch(() => ({}))
      if (!r.ok) {
        const message =
          typeof data?.error === 'string' && data.error.trim().length
            ? data.error
            : 'Failed to load order'
        const err = new Error(message) as Error & { status?: number }
        err.status = r.status
        throw err
      }
      return data
    }

    fetchOrder(id)
      .catch(async (err: unknown) => {
        const status = (err as { status?: number })?.status
        if (status === 404 && fallbackOrderNumber) {
          return fetchOrder(fallbackOrderNumber)
        }
        throw err
      })
      .then(async (r) => {
        return r
      })
      .then((data) => {
        const o = data.order as FullOrder
        if (!o || !o.customer) {
          throw new Error('Order details are incomplete')
        }
        setFullOrder(o)
        const sn = (o.statusNotes as Record<string, string>) || {}
        const iso =
          sn.country_iso || resolveCountryIso(sn.country)
        setCountryIso(iso)
        setForm({
          fullName: o.customer.fullName,
          phone: o.customer.phone,
          city: o.customer.city || '',
          address: [o.customer.address1, o.customer.address2].filter(Boolean).join(', '),
        })
        const edits: Record<string, { quantity: number; priceInt: number }> = {}
        for (const it of o.items || []) {
          edits[it.id] = { quantity: it.quantity, priceInt: it.priceInt }
        }
        setLineEdits(edits)
        setFeedbackComment(o.notes || '')
        setDeliveryFeeMajor(((o.deliveryFee || 0) / 100).toFixed(2))
        const st = sn.sell_type as typeof sellType
        setSellType(
          ['default', 'down_sell', 'up_sell', 'cross_sell'].includes(st)
            ? st
            : 'default'
        )
        setFeedbackProductId(sn.feedback_product_id || '')
        setFeedbackProductTitle(sn.feedback_product_title || '')
      })
      .catch((err: unknown) => {
        const status = (err as { status?: number })?.status
        // If detail load fails with 404, refresh queue from server and let
        // the normal selection effect pick a valid first order.
        if (status === 404) {
          setSelectedId(null)
          setFullOrder(null)
          fetchList()
          return
        }
        const message =
          err instanceof Error && err.message.trim().length
            ? err.message
            : 'Failed to load order'
        toast.error(message)
      })
      .finally(() => setLoadingDetail(false))
  }, [fetchList])

  useEffect(() => {
    if (isAdmin && !adminDetailMode) return
    if (filteredOrders.length && !selectedId) {
      loadOrder(filteredOrders[0].id, filteredOrders[0].orderNumber)
    } else if (selectedId && !filteredOrders.find((o) => o.id === selectedId)) {
      setSelectedId(null)
      setFullOrder(null)
      if (filteredOrders[0]) loadOrder(filteredOrders[0].id, filteredOrders[0].orderNumber)
    }
  }, [filteredOrders, selectedId, loadOrder, isAdmin, adminDetailMode])

  const firstItem = fullOrder?.items?.[0]
  const variantOptionValues = formatVariantOptionValues(
    firstItem?.variant?.optionValues
  )
  const sku =
    firstItem?.variant?.sku ||
    (firstItem?.variant?.name?.trim()
      ? firstItem.variant.name.slice(0, 20)
      : null) ||
    variantOptionValues ||
    '—'
  const productTitle = firstItem?.product?.title || '—'

  const computedOrderTotal = useMemo(() => {
    if (!fullOrder) return 0
    let sub = 0
    for (const it of fullOrder.items) {
      const e = lineEdits[it.id]
      if (e) sub += e.quantity * e.priceInt
      else sub += it.subtotal
    }
    const extra = Math.round((parseFloat(deliveryFeeMajor) || 0) * 100)
    return sub + extra
  }, [fullOrder, lineEdits, deliveryFeeMajor])

  const saveDeliveryFee = async () => {
    if (!fullOrder) return
    if (!['LEAD', 'CONFIRMED'].includes(fullOrder.status)) return
    const next = Math.round((parseFloat(deliveryFeeMajor) || 0) * 100)
    if (next === (fullOrder.deliveryFee || 0)) return
    setSavingDeliveryFee(true)
    try {
      const res = await fetch(`/api/admin/orders/${fullOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deliveryFee: parseFloat(deliveryFeeMajor) || 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update')
      toast.success('Extra delivery updated')
      await loadOrder(fullOrder.id)
      fetchList()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed')
      setDeliveryFeeMajor(((fullOrder.deliveryFee || 0) / 100).toFixed(2))
    } finally {
      setSavingDeliveryFee(false)
    }
  }

  const handleProductPick = async (row: ProductPickRow) => {
    if (!fullOrder) return
    if (productPickerPurpose === 'feedback') {
      setFeedbackProductId(row.productId)
      setFeedbackProductTitle(
        row.label.includes(' · ') ? row.label.split(' · ')[0]!.trim() : row.label
      )
      return
    }
    if (productPickerPurpose === 'add') {
      try {
        const res = await fetch(`/api/admin/orders/${fullOrder.id}/items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: row.productId,
            variantId: row.variantId || undefined,
            quantity: 1,
            priceInt: row.priceInt,
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to add')
        toast.success('Product added to order')
        await loadOrder(fullOrder.id)
        fetchList()
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : 'Failed')
      }
      return
    }
    if (productPickerPurpose === 'swap' && swapItemId) {
      try {
        const res = await fetch(
          `/api/admin/orders/${fullOrder.id}/items/${swapItemId}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              productId: row.productId,
              variantId: row.variantId,
            }),
          }
        )
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to update line')
        toast.success('Line product updated')
        setSwapItemId(null)
        await loadOrder(fullOrder.id)
        fetchList()
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : 'Failed')
      }
    }
  }

  const openConfirm = () => {
    if (!fullOrder) return
    const sel = getTenantSelection()
    const tenantId =
      sel.mode === 'one' ? sel.tenantId : fullOrder.tenantId
    fetch(`/api/admin/warehouses?tenantId=${encodeURIComponent(tenantId)}`)
      .then((r) => r.json())
      .then((d) => {
        const list = d.warehouses || []
        setWarehouses(list)
        setWarehouseId(list[0]?.id || '')
        setConfirmOpen(true)
        if (!list.length) toast.error('No warehouses for this project')
      })
      .catch(() => {
        toast.error('Could not load warehouses')
      })
  }

  const countryDisplayName = useMemo(() => {
    if (!countryIso) return ''
    return Country.getCountryByCode(countryIso)?.name || ''
  }, [countryIso])

  const handleUpdateInfo = async () => {
    if (!fullOrder) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/orders/${fullOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: {
            fullName: form.fullName,
            phone: form.phone,
            city: form.city || null,
            address1: form.address.split(',')[0]?.trim() || fullOrder.customer.address1,
            address2: form.address.includes(',')
              ? form.address.split(',').slice(1).join(',').trim() || null
              : fullOrder.customer.address2,
          },
          country: countryDisplayName || null,
          statusNotesPatch: countryIso
            ? { country_iso: countryIso, country: countryDisplayName }
            : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      toast.success('Information updated')
      await loadOrder(fullOrder.id)
      fetchList()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Update failed')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveFeedback = async () => {
    if (!fullOrder) return
    setSavingFeedback(true)
    try {
      const res = await fetch(`/api/admin/orders/${fullOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNotes: feedbackComment || null,
          statusNotesPatch: {
            sell_type: sellType,
            feedback_product_id: feedbackProductId || '',
            feedback_product_title: feedbackProductTitle || '',
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      toast.success('Feedback saved')
      await loadOrder(fullOrder.id)
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSavingFeedback(false)
    }
  }

  const saveLineItem = async (itemId: string) => {
    if (!fullOrder) return
    const e = lineEdits[itemId]
    const it = fullOrder.items.find((i) => i.id === itemId)
    if (!e || !it) return
    if (e.quantity === it.quantity && e.priceInt === it.priceInt) return
    setSavingLine(itemId)
    try {
      const res = await fetch(
        `/api/admin/orders/${fullOrder.id}/items/${itemId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quantity: e.quantity,
            priceInt: e.priceInt,
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      toast.success('Line updated')
      await loadOrder(fullOrder.id)
      fetchList()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSavingLine(null)
    }
  }

  const patchCallback = async (isoTime: string) => {
    if (!fullOrder) return
    setActionLoading('later')
    const t = isoTime
    try {
      const res = await fetch(`/api/admin/orders/${fullOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callbackTime: t }),
      })
      if (!res.ok) throw new Error('Failed')
      toast.success('Callback scheduled')
      fetchList()
      loadOrder(fullOrder.id)
    } catch {
      toast.error('Failed to schedule callback')
    } finally {
      setActionLoading(null)
    }
  }

  const postStatus = async (
    status: string,
    statusNotes?: Record<string, string>
  ) => {
    if (!fullOrder) return
    setActionLoading(status)
    try {
      const res = await fetch(`/api/admin/orders/${fullOrder.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          notes: fullOrder.notes || undefined,
          statusNotes,
        }),
      })
      if (!res.ok) throw new Error('Failed')
      toast.success('Status updated')
      fetchList()
      loadOrder(fullOrder.id)
    } catch {
      toast.error('Action failed')
    } finally {
      setActionLoading(null)
    }
  }

  const postNoReply = async () => {
    if (!fullOrder) return
    setActionLoading('noreply')
    try {
      const res = await fetch(`/api/admin/orders/${fullOrder.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: fullOrder.status,
          statusNotes: {
            no_reply: new Date().toISOString(),
          },
        }),
      })
      if (!res.ok) throw new Error('Failed')
      toast.success('Marked as no reply')
      fetchList()
      loadOrder(fullOrder.id)
    } catch {
      toast.error('Action failed')
    } finally {
      setActionLoading(null)
    }
  }

  const handleConfirmed = async () => {
    if (!fullOrder || !warehouseId) {
      toast.error('Select a warehouse')
      return
    }
    setActionLoading('confirm')
    try {
      const res = await fetch(`/api/admin/orders/${fullOrder.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          warehouseId,
          customer: {
            fullName: form.fullName,
            phone: form.phone,
            city: form.city || undefined,
            address1: form.address.split(',')[0]?.trim() || undefined,
            address2: form.address.includes(',')
              ? form.address.split(',').slice(1).join(',').trim()
              : undefined,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Confirm failed')
      toast.success('Order confirmed')
      setConfirmOpen(false)
      fetchList()
      loadOrder(fullOrder.id)
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Confirm failed')
    } finally {
      setActionLoading(null)
    }
  }

  const openAdminOrder = (id: string, orderNumber: string) => {
    setAdminDetailMode(true)
    loadOrder(id, orderNumber)
  }

  const backToAdminBoard = () => {
    setAdminDetailMode(false)
    setSelectedId(null)
    setFullOrder(null)
  }

  if (!me) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  const cur = fullOrder ? tenantFmt(fullOrder) : null
  const showAgentQueue = !isAdmin || adminDetailMode

  if (isAdmin && !adminDetailMode) {
    return (
      <div className="flex min-h-0 min-w-0 w-full max-w-none flex-1 flex-col bg-slate-100">
        <CallCenterAdminBoard
          orders={orders}
          agents={agents}
          loading={loadingList}
          onOpenOrder={openAdminOrder}
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 min-w-0 w-full max-w-none flex-1 flex-col bg-slate-100">
      {isAdmin && adminDetailMode && (
        <CallCenterAdminBackBar onBack={backToAdminBoard} />
      )}
      {me.callCenterScope === 'CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY' && (
        <div className="flex w-full gap-2 border-b bg-white px-4 py-2">
          <Button
            variant={activeTab === 'to_confirm' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setActiveTab('to_confirm')
              setSelectedId(null)
              setFullOrder(null)
            }}
          >
            To confirm
          </Button>
          <Button
            variant={activeTab === 'follow_up' ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setActiveTab('follow_up')
              setSelectedId(null)
              setFullOrder(null)
            }}
          >
            Follow up
          </Button>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 w-full flex-1 overflow-hidden">
        {showAgentQueue && (
        <aside className="flex w-52 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white sm:w-60 md:w-64">
          <div className="shrink-0 border-b border-slate-100 p-2">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Queue (
              {filteredOrders.length}
              {searchPhone.trim() && orders.length !== filteredOrders.length
                ? ` / ${orders.length}`
                : ''}
              )
            </div>
            <Input
              placeholder="Search here by phone"
              value={searchPhone}
              onChange={(e) => setSearchPhone(e.target.value)}
              className="h-9 w-full rounded-lg border-slate-200 bg-slate-50 text-sm"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
          {loadingList ? (
            <div className="space-y-1 p-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="w-full border-b border-slate-100 px-3 py-2.5"
                >
                  <div className="h-4 w-28 rounded bg-slate-200 animate-pulse" />
                  <div className="mt-2 h-3 w-40 rounded bg-slate-200 animate-pulse" />
                  <div className="mt-2 h-3 w-20 rounded bg-slate-200 animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            filteredOrders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => loadOrder(o.id, o.orderNumber)}
                className={cn(
                  'w-full border-b border-slate-100 px-3 py-2.5 text-left text-sm transition-colors hover:bg-slate-50',
                  selectedId === o.id && 'border-l-4 border-l-[#1a56a8] bg-sky-50'
                )}
              >
                <div className="font-semibold text-slate-800">{o.orderNumber}</div>
                {isAdmin && o.tenant?.name && (
                  <div className="truncate text-xs font-medium text-indigo-600">{o.tenant.name}</div>
                )}
                <div className="truncate text-slate-600">{o.customer?.phone}</div>
                <div className="text-xs text-slate-500">{o.status}</div>
              </button>
            ))
          )}
          </div>
        </aside>
        )}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white/30">
          {!fullOrder && !loadingDetail && (
            <div className="flex h-64 items-center justify-center p-6 text-slate-500">
              {filteredOrders.length === 0
                ? 'No orders in this queue.'
                : 'Select an order from the queue.'}
            </div>
          )}
          {loadingDetail && (
            <div className="p-4 sm:p-6 space-y-4">
              <div className="h-14 w-full rounded-xl bg-slate-200 animate-pulse" />
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="h-72 rounded-xl bg-slate-100 border border-slate-200 animate-pulse" />
                <div className="h-72 rounded-xl bg-slate-100 border border-slate-200 animate-pulse" />
              </div>
              <div className="h-24 w-full rounded-xl bg-slate-200 animate-pulse" />
            </div>
          )}
          {fullOrder && cur && !loadingDetail && (
            <>
              <div className="w-full border-b border-slate-200 bg-white px-3 py-4 sm:px-4 sm:py-5">
                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && fullOrder.tenant?.name && (
                    <span className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1.5 text-sm font-semibold text-indigo-800">
                      {fullOrder.tenant.name}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-full border-2 border-sky-300 bg-sky-100 px-6 text-sm font-semibold text-sky-900"
                    disabled={!!actionLoading}
                    onClick={() => {
                      if (!fullOrder) return
                      if (fullOrder.callbackTime) {
                        setCallbackDate(new Date(fullOrder.callbackTime))
                      } else {
                        setCallbackDate(new Date(Date.now() + 4 * 3600000))
                      }
                      setCallbackOpen(true)
                    }}
                  >
                    <Clock className="mr-2 h-4 w-4" />
                    {actionLoading === 'later' ? '…' : 'Call later'}
                  </Button>
                  <Button
                    type="button"
                    className="h-11 rounded-full bg-slate-800 px-6 text-sm font-semibold text-white hover:bg-slate-900"
                    disabled={!!actionLoading}
                    onClick={() => postNoReply()}
                  >
                    No replay
                  </Button>
                  {canConfirm && fullOrder.status === 'LEAD' && (
                    <Button
                      type="button"
                      className="h-11 rounded-full bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-700"
                      disabled={!!actionLoading}
                      onClick={openConfirm}
                    >
                      Confirmed
                    </Button>
                  )}
                  <Button
                    type="button"
                    className="h-11 rounded-full bg-amber-400 px-6 text-sm font-semibold text-slate-900 hover:bg-amber-500"
                    disabled={!!actionLoading}
                    onClick={() =>
                      postStatus('REFUSED', { outcome: 'Wrong order' })
                    }
                  >
                    Wrong order
                  </Button>
                  <Button
                    type="button"
                    className="h-11 rounded-full bg-red-600 px-6 text-sm font-semibold text-white hover:bg-red-700"
                    disabled={!!actionLoading}
                    onClick={() =>
                      postStatus('REFUSED', { outcome: 'Cancelled order' })
                    }
                  >
                    Cancelled order
                  </Button>
                  {fullOrder.callbackTime && (
                    <span className="text-xs font-medium text-slate-600 sm:text-sm">
                      Callback at{' '}
                      {new Date(fullOrder.callbackTime).toLocaleString()}
                    </span>
                  )}
                  <Link href={`/admin/orders/${fullOrder.id}`}>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 rounded-full px-6 text-sm font-semibold"
                    >
                      Full order page
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="border-b border-slate-200 bg-slate-100 shadow-sm">
                <div className="p-3 sm:p-4 md:p-5">
                  <div className="grid w-full min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6 xl:gap-8">
                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <Users className="h-5 w-5 text-[#1a56a8]" />
                      Lead information
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-teal-300 text-teal-700 hover:bg-teal-50"
                      onClick={() => setHistOpen(true)}
                    >
                      <History className="mr-1 h-4 w-4" />
                      Lead histories
                    </Button>
                  </div>
                  <table className="w-full text-sm">
                    <tbody>
                      {[
                        ['ref n', fullOrder.orderNumber],
                        ['date', new Date(fullOrder.createdAt).toLocaleDateString()],
                        [
                          'country',
                          countryDisplayName ||
                            (fullOrder.statusNotes as Record<string, string>)?.country ||
                            '—',
                        ],
                        ['name', fullOrder.customer.fullName],
                        ['phone', fullOrder.customer.phone],
                        [
                          'address',
                          [fullOrder.customer.address1, fullOrder.customer.address2]
                            .filter(Boolean)
                            .join(', '),
                        ],
                        ['city', fullOrder.customer.city || '—'],
                        ['sku', sku],
                        ['product', productTitle],
                      ].map(([k, v]) => (
                        <tr key={String(k)} className="border-b border-slate-100">
                          <td className="w-36 px-4 py-2.5 text-slate-500">{k}</td>
                          <td className="px-4 py-2.5 font-medium text-slate-900">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <Users className="h-5 w-5 text-[#1a56a8]" />
                      User information [{fullOrder.orderNumber}]
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`mailto:?body=${encodeURIComponent(`Order ${fullOrder.orderNumber}`)}`}
                        className="rounded-md p-2 text-slate-600 hover:bg-slate-200"
                        aria-label="Email"
                      >
                        <Mail className="h-5 w-5" />
                      </a>
                      <a
                        href={`https://wa.me/${fullOrder.customer.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md p-2 text-green-600 hover:bg-slate-200"
                        aria-label="WhatsApp"
                      >
                        <MessageCircle className="h-5 w-5" />
                      </a>
                      <a
                        href={`tel:${fullOrder.customer.phone}`}
                        className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        <Phone className="h-4 w-4" />
                        {fullOrder.customer.phone}
                      </a>
                    </div>
                  </div>
                  <div className="space-y-3 p-4">
                    <div>
                      <Label className="text-slate-600">Fullname</Label>
                      <Input
                        value={form.fullName}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, fullName: e.target.value }))
                        }
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-slate-600">Phone</Label>
                      <Input
                        value={form.phone}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, phone: e.target.value }))
                        }
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-slate-600">Country</Label>
                      <div className="mt-1">
                        <SearchableSelect
                          options={COUNTRY_OPTIONS}
                          value={countryIso}
                          onValueChange={(v) => {
                            setCountryIso(v)
                            setForm((f) => ({ ...f, city: '' }))
                          }}
                          placeholder="Search country…"
                          searchPlaceholder="Type to search countries…"
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-slate-600">City</Label>
                      <div className="mt-1">
                        <SearchableSelect
                          options={cityOptions}
                          value={form.city}
                          onValueChange={(v) =>
                            setForm((f) => ({ ...f, city: v }))
                          }
                          placeholder={
                            countryIso
                              ? 'Search city…'
                              : 'Select a country first'
                          }
                          searchPlaceholder="Type to search cities…"
                          disabled={!countryIso}
                          emptyText={
                            countryIso ? 'No city match' : 'Pick country first'
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-slate-600">Address</Label>
                      <Input
                        value={form.address}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, address: e.target.value }))
                        }
                        className="mt-1"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={handleUpdateInfo}
                      disabled={saving}
                      className="w-full bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
                    >
                      {saving ? 'Saving…' : 'Update Information'}
                    </Button>
                  </div>
                </section>
                  </div>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-5">
                <div className="w-full max-w-none space-y-5">
              <section className="w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2 font-semibold text-slate-800">
                    <ShoppingBag className="h-5 w-5 text-[#1a56a8]" />
                    Products infos
                  </div>
                  {['LEAD', 'CONFIRMED'].includes(fullOrder.status) && (
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1 bg-[#1a56a8] text-white hover:bg-[#154a90]"
                      onClick={() => {
                        setProductPickerPurpose('add')
                        setProductPickerTitle('Add product to order')
                        setProductPickerOpen(true)
                      }}
                    >
                      <PackagePlus className="h-4 w-4" />
                      Add product
                    </Button>
                  )}
                </div>
                <div className="overflow-x-auto p-4">
                  {fullOrder.items.map((it, idx) => {
                    const edit = lineEdits[it.id] || {
                      quantity: it.quantity,
                      priceInt: it.priceInt,
                    }
                    const lineTotal = edit.quantity * edit.priceInt
                    const img = itemImageUrl(it)
                    const optionValuesLabel = formatVariantOptionValues(
                      it.variant?.optionValues
                    )
                    const variantSuffix = it.variant?.sku
                      ? `/${it.variant.sku}`
                      : it.variant?.name?.trim()
                        ? `/${it.variant.name}`
                        : optionValuesLabel
                          ? `/${optionValuesLabel}`
                          : it.variant?.id
                            ? `/#${it.variant.id.slice(0, 6)}`
                            : ''
                    const label = `${it.product.title}${variantSuffix}`
                    const variantDisplay =
                      it.variant?.sku ||
                      (it.variant?.name?.trim() ? it.variant.name : null) ||
                      optionValuesLabel ||
                      (it.variant?.id ? `#${it.variant.id.slice(0, 8)}` : null)
                    return (
                      <div
                        key={it.id}
                        className="mb-6 border-b border-slate-100 pb-6 last:mb-0 last:border-0 last:pb-0"
                      >
                        <h4 className="mb-3 font-semibold text-slate-800">
                          Product Number {idx + 1}
                        </h4>
                        <div className="flex w-full min-w-[min(100%,720px)] flex-wrap items-end gap-3 lg:flex-nowrap">
                          <div className="min-w-[180px] flex-1">
                            <Label className="text-xs text-slate-500">
                              Product / SKU
                            </Label>
                            <Input readOnly value={label} className="mt-1 bg-slate-50" />
                            <div className="mt-2">
                              <Label className="text-xs text-slate-500">
                                Variant
                              </Label>
                              <div className="mt-1 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                                {variantDisplay ? variantDisplay : '—'}
                              </div>
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="mb-0.5 shrink-0 gap-1"
                            disabled={
                              !['LEAD', 'CONFIRMED'].includes(fullOrder.status)
                            }
                            onClick={() => {
                              setSwapItemId(it.id)
                              setProductPickerPurpose('swap')
                              setProductPickerTitle(
                                `Change product — line ${idx + 1}`
                              )
                              setProductPickerOpen(true)
                            }}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Change product
                          </Button>
                          <div className="w-28">
                            <Label className="text-xs text-slate-500">Price</Label>
                            <Input
                              type="number"
                              step="0.01"
                              className="mt-1"
                              value={(edit.priceInt / 100).toFixed(2)}
                              onChange={(e) => {
                                const major = parseFloat(e.target.value) || 0
                                setLineEdits((s) => ({
                                  ...s,
                                  [it.id]: {
                                    ...edit,
                                    priceInt: Math.round(major * 100),
                                  },
                                }))
                              }}
                              onBlur={() => saveLineItem(it.id)}
                            />
                          </div>
                          <div className="w-24">
                            <Label className="text-xs text-slate-500">Quantity</Label>
                            <Input
                              type="number"
                              min={1}
                              className="mt-1"
                              value={edit.quantity}
                              onChange={(e) =>
                                setLineEdits((s) => ({
                                  ...s,
                                  [it.id]: {
                                    ...edit,
                                    quantity: Math.max(
                                      1,
                                      parseInt(e.target.value, 10) || 1
                                    ),
                                  },
                                }))
                              }
                              onBlur={() => saveLineItem(it.id)}
                            />
                          </div>
                          <div className="w-32">
                            <Label className="text-xs text-slate-500">Total</Label>
                            <Input
                              readOnly
                              className="mt-1 bg-slate-50"
                              value={fmtMoney(lineTotal, cur)}
                            />
                          </div>
                          <div className="flex w-28 flex-col items-center">
                            <Label className="text-xs text-slate-500">
                              Picture
                            </Label>
                            <button
                              type="button"
                              disabled={!img}
                              onClick={() => img && setLineImagePreview(img)}
                              className="mt-1 flex h-20 w-20 items-center justify-center overflow-hidden rounded-md border bg-slate-50 disabled:cursor-default"
                              title={img ? 'View variant image' : undefined}
                            >
                              {img ? (
                                <Image
                                  src={img}
                                  alt={
                                    it.variant?.name ||
                                    it.product.title ||
                                    'Product'
                                  }
                                  width={80}
                                  height={80}
                                  className="h-full w-full object-cover"
                                  unoptimized
                                />
                              ) : (
                                <ImageIcon className="h-8 w-8 text-slate-300" />
                              )}
                            </button>
                          </div>
                          {savingLine === it.id && (
                            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                          )}
                        </div>
                      </div>
                    )
                  })}
                  <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
                    <div className="w-40">
                      <Label className="text-xs text-slate-500">
                        Extra livraison (optional)
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        className="mt-1"
                        value={deliveryFeeMajor}
                        disabled={
                          !['LEAD', 'CONFIRMED'].includes(fullOrder.status) ||
                          savingDeliveryFee
                        }
                        onChange={(e) => setDeliveryFeeMajor(e.target.value)}
                        onBlur={() => void saveDeliveryFee()}
                      />
                      <p className="mt-1 text-[11px] text-slate-400">
                        Usually 0 — included in product price
                      </p>
                    </div>
                    {savingDeliveryFee && (
                      <Loader2 className="mb-6 h-5 w-5 animate-spin text-slate-400" />
                    )}
                  </div>
                </div>
              </section>

              <section className="w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                  <span className="font-semibold text-slate-800">Order feedback</span>
                  <span className="ml-4 text-slate-600">
                    Total: {fmtMoney(computedOrderTotal, cur)}
                  </span>
                </div>
                <div className="grid gap-6 p-4 lg:grid-cols-2">
                  <div>
                    <Label className="text-slate-600">Comment</Label>
                    <Textarea
                      placeholder="comment here."
                      className="mt-2 min-h-[120px]"
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                    />
                  </div>
                  <div className="space-y-4">
                    <Label className="text-slate-600">Feedback type</Label>
                    <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                      {(
                        [
                          ['default', 'default'],
                          ['Down-sell', 'down_sell'],
                          ['Up-sell', 'up_sell'],
                          ['Cross-sell', 'cross_sell'],
                        ] as const
                      ).map(([lab, val]) => (
                        <label
                          key={val}
                          className="flex cursor-pointer items-center gap-2"
                        >
                          <input
                            type="radio"
                            name="sellType"
                            checked={sellType === val}
                            onChange={() => setSellType(val)}
                            className="h-4 w-4 accent-[#1a56a8]"
                          />
                          {lab}
                        </label>
                      ))}
                    </div>
                    <div>
                      <Label className="text-slate-600">Products</Label>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-auto min-h-10 min-w-[220px] flex-1 justify-start py-2 text-left font-normal"
                          onClick={() => {
                            setProductPickerPurpose('feedback')
                            setProductPickerTitle('Select product (feedback)')
                            setProductPickerOpen(true)
                          }}
                        >
                          <span className="line-clamp-2">
                            {feedbackProductId
                              ? feedbackProductTitle || 'Product selected'
                              : 'Select a Product'}
                          </span>
                        </Button>
                        {feedbackProductId ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFeedbackProductId('')
                              setFeedbackProductTitle('')
                            }}
                          >
                            Clear
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleSaveFeedback}
                      disabled={savingFeedback}
                    >
                      {savingFeedback ? 'Saving…' : 'Save feedback'}
                    </Button>
                  </div>
                </div>
              </section>
                </div>
              </div>
            </>
          )}
          {fullOrder && (
            <ProductSearchDialog
              open={productPickerOpen}
              onOpenChange={(v) => {
                setProductPickerOpen(v)
                if (!v) setSwapItemId(null)
              }}
              tenantId={fullOrder.tenantId}
              title={productPickerTitle}
              onPick={handleProductPick}
            />
          )}

          <Dialog
            open={!!lineImagePreview}
            onOpenChange={(v) => !v && setLineImagePreview(null)}
          >
            <DialogContent className="max-w-md p-2 sm:max-w-lg">
              <DialogHeader className="sr-only">
                <DialogTitle>Product variant image</DialogTitle>
              </DialogHeader>
              {lineImagePreview ? (
                <div className="relative aspect-square w-full overflow-hidden rounded-md bg-slate-50">
                  <Image
                    src={lineImagePreview}
                    alt="Product variant"
                    fill
                    className="object-contain"
                    unoptimized
                  />
                </div>
              ) : null}
            </DialogContent>
          </Dialog>
        </main>
      </div>

      <Dialog open={histOpen} onOpenChange={setHistOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Lead histories</DialogTitle>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto text-sm">
            {fullOrder &&
              Object.entries(
                (fullOrder.statusNotes as Record<string, string>) || {}
              ).map(([k, v]) => (
                <div key={k} className="border-b pb-2">
                  <span className="font-semibold text-slate-700">{k}</span>
                  <p className="text-slate-600">{v}</p>
                </div>
              ))}
            {fullOrder?.callbackTime && (
              <p className="text-slate-600">
                <strong>Callback:</strong>{' '}
                {new Date(fullOrder.callbackTime).toLocaleString()}
              </p>
            )}
            {fullOrder &&
              !Object.keys((fullOrder.statusNotes as object) || {}).length &&
              !fullOrder.callbackTime && (
                <p className="text-slate-500">No history entries yet.</p>
              )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={callbackOpen} onOpenChange={setCallbackOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Schedule callback</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-slate-600">
              Pick the date when you will call this client.
            </p>
            <div className="space-y-2">
              <Label className="text-slate-700">Callback date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    data-empty={!callbackDate}
                    className="w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground"
                  >
                    {callbackDate ? (
                      format(callbackDate, 'PPP')
                    ) : (
                      <span>Pick a date</span>
                    )}
                    <ChevronDownIcon className="h-4 w-4 opacity-70" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto bg-white p-0 shadow-sm z-[60] border border-slate-200 rounded-lg"
                  align="start"
                >
                  <Calendar
                    mode="single"
                    selected={callbackDate ?? undefined}
                    onSelect={(d) => setCallbackDate(d ?? null)}
                    defaultMonth={callbackDate ?? undefined}
                    className="bg-white"
                    disabled={(date) =>
                      date < new Date(new Date().setHours(0, 0, 0, 0))
                    }
                  />
                </PopoverContent>
              </Popover>
            </div>
            {callbackDate && (
              <p className="text-sm text-slate-600">
                Callback on{' '}
                <span className="font-semibold">
                  {format(callbackDate, 'PPPP')}
                </span>
                .
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCallbackOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-[#1a56a8] text-white hover:bg-[#154a90]"
              disabled={!callbackDate || !!actionLoading}
              onClick={async () => {
                if (!callbackDate) return
                const iso = callbackDate.toISOString()
                await patchCallback(iso)
                setCallbackOpen(false)
              }}
            >
              {actionLoading === 'later' ? 'Saving…' : 'Save callback'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm order — select warehouse</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <Label>Warehouse</Label>
            <Select value={warehouseId} onValueChange={setWarehouseId}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Choose warehouse" />
              </SelectTrigger>
              <SelectContent>
                {warehouses.length === 0 ? (
                  <SelectItem value="__none__" disabled>
                    No warehouses
                  </SelectItem>
                ) : (
                  warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.city})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={handleConfirmed}
              disabled={actionLoading === 'confirm'}
            >
              {actionLoading === 'confirm' ? 'Confirming…' : 'Confirm order'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
