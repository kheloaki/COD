'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import {
  Loader2,
  Truck,
  RefreshCw,
  PackagePlus,
  FileText,
  ExternalLink,
  Package,
} from 'lucide-react'
import { useCurrency } from '@/hooks/use-currency'
import { getTenantSelection } from '@/lib/tenant-client'

interface Order {
  id: string
  orderNumber: string
  status: string
  total: number
  createdAt: string
  deliveryTrackingId?: string | null
  ozonLastStatusLabel?: string | null
  deliveryLastError?: string | null
  customer: { fullName: string; phone: string; city: string | null }
  warehouse?: { id: string; name: string; city: string } | null
}

interface DeliveryNote {
  id: string
  ref: string
  pdfStandard: string
  pdfTicketsA4: string
  pdfTickets10cm: string
  parcelCount: number
  createdAt: string | null
  parcels: Array<{
    orderId: string
    orderNumber: string
    trackingNumber: string
  }>
}

export function DeliveryPageContent() {
  const router = useRouter()
  const { formatCurrency } = useCurrency()
  const [me, setMe] = useState<{ role: string; department: string | null } | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [notes, setNotes] = useState<DeliveryNote[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [blBusy, setBlBusy] = useState(false)
  const [manualTracks, setManualTracks] = useState('')
  const [tab, setTab] = useState('colis')

  useEffect(() => {
    fetch('/api/admin/me')
      .then((r) => r.json())
      .then((data) => {
        const user = data.user
        if (!user) {
          router.replace('/admin/dashboard')
          return
        }
        if (user.role === 'AGENT' && user.department !== 'DELIVERY') {
          router.replace('/admin/dashboard')
          return
        }
        setMe(user)
      })
      .catch(() => router.replace('/admin/dashboard'))
  }, [router])

  const tenantParams = useCallback(() => {
    const params = new URLSearchParams()
    const sel = getTenantSelection()
    if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
    return params
  }, [])

  const loadOrders = useCallback(() => {
    if (!me) return
    const params = tenantParams()
    params.set('page', '1')
    params.set('limit', '50')
    params.set('department', 'delivery')
    setLoading(true)
    fetch(`/api/admin/orders?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setOrders(data.orders || [])
      })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false))
  }, [me, tenantParams])

  const loadNotes = useCallback(() => {
    if (!me) return
    const params = tenantParams()
    fetch(`/api/admin/delivery-notes?${params}`)
      .then((r) => r.json())
      .then((data) => setNotes(data.notes || []))
      .catch(() => setNotes([]))
  }, [me, tenantParams])

  useEffect(() => {
    loadOrders()
    loadNotes()
  }, [loadOrders, loadNotes])

  useEffect(() => {
    const onTenant = () => {
      setSelectedIds([])
      loadOrders()
      loadNotes()
    }
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [loadOrders, loadNotes])

  const withTracking = useMemo(
    () => orders.filter((o) => Boolean(o.deliveryTrackingId?.trim())),
    [orders],
  )
  const withoutTracking = useMemo(
    () => orders.filter((o) => !o.deliveryTrackingId?.trim()),
    [orders],
  )

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const selectAllWithTracking = () => {
    setSelectedIds(withTracking.map((o) => o.id))
  }

  const shipToOzon = async (orderId: string) => {
    setBusyId(orderId)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/ozon-ship`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create colis')
      toast.success(
        data.alreadyCreated
          ? `Already on Ozon: ${data.trackingId}`
          : `Colis créé: ${data.trackingId}`,
      )
      loadOrders()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Ozon ship failed')
    } finally {
      setBusyId(null)
    }
  }

  const syncOzon = async (orderId: string) => {
    setBusyId(orderId)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/ozon-sync`, {
        method: 'POST',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Sync failed')
      toast.success(`Ozon: ${data.statusLabel}`)
      loadOrders()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Sync failed')
    } finally {
      setBusyId(null)
    }
  }

  const createBon = async (createMissingParcels: boolean) => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one order')
      return
    }
    setBlBusy(true)
    try {
      const res = await fetch('/api/admin/delivery-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderIds: selectedIds,
          createMissingParcels,
        }),
      })
      const data = await res.json()
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || 'Failed to create bon de livraison')
      }
      toast.success(`Bon créé: ${data.ref} (${data.parcelCount} colis)`)
      setSelectedIds([])
      loadOrders()
      loadNotes()
      setTab('bons')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'BL failed')
    } finally {
      setBlBusy(false)
    }
  }

  const createManualBon = async () => {
    const numbers = manualTracks
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (numbers.length === 0) {
      toast.error('Enter at least one tracking number')
      return
    }
    const sel = getTenantSelection()
    if (sel.mode !== 'one') {
      toast.error('Select a store in the header to create a manual BL')
      return
    }
    setBlBusy(true)
    try {
      const res = await fetch('/api/admin/delivery-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: sel.tenantId,
          trackingNumbers: numbers,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create BL')
      toast.success(`Bon créé: ${data.ref}`)
      setManualTracks('')
      loadNotes()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'BL failed')
    } finally {
      setBlBusy(false)
    }
  }

  if (!me) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-neutral-500" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Delivery</h1>
          <p className="text-lg text-neutral-400 mt-2 font-medium">
            Colis Ozon and bons de livraison (BL)
          </p>
        </div>
        <Link href="/admin/integrations">
          <Button variant="outline" className="rounded-xl">
            Integrations
          </Button>
        </Link>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        <TabsList className="rounded-xl bg-neutral-100 p-1 h-auto">
          <TabsTrigger value="colis" className="rounded-lg px-4 py-2 gap-2 data-[state=active]:bg-white">
            <Package className="h-4 w-4" />
            Colis
            <span className="text-xs text-neutral-500">({orders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="bons" className="rounded-lg px-4 py-2 gap-2 data-[state=active]:bg-white">
            <FileText className="h-4 w-4" />
            Bons
            <span className="text-xs text-neutral-500">({notes.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="colis" className="mt-0 space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
            <CardHeader className="px-8 pt-8">
              <CardTitle className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Truck className="h-6 w-6" />
                Colis Ozon
              </CardTitle>
              <CardDescription className="text-neutral-400 font-medium">
                Create parcels on Ozon for confirmed orders, then sync status. After tracking exists, use the Bons tab
                to print a delivery note (BL).
              </CardDescription>
            </CardHeader>
            <CardContent className="px-8 pb-8">
              {loading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-neutral-500" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-transparent border-b border-neutral-100 hover:bg-transparent">
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Order</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Customer</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Ozon</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Status</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Total</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-12 text-neutral-500 font-medium">
                          No delivery orders found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      orders.map((order) => {
                        const busy = busyId === order.id
                        return (
                          <TableRow
                            key={order.id}
                            className="hover:bg-neutral-50/50 border-b border-neutral-50"
                          >
                            <TableCell className="font-bold text-slate-800 py-4">
                              {order.orderNumber}
                              {order.warehouse?.name && (
                                <span className="block text-xs text-neutral-500 font-medium">
                                  {order.warehouse.name}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-slate-700 py-4">
                              {order.customer?.fullName || '-'}
                              {order.customer?.city && (
                                <span className="block text-xs text-neutral-500">
                                  {order.customer.city}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="py-4 text-sm">
                              {order.deliveryTrackingId ? (
                                <div>
                                  <span className="font-mono text-xs text-slate-800">
                                    {order.deliveryTrackingId}
                                  </span>
                                  {order.ozonLastStatusLabel && (
                                    <span className="block text-xs text-emerald-700 mt-0.5">
                                      {order.ozonLastStatusLabel}
                                    </span>
                                  )}
                                </div>
                              ) : order.deliveryLastError ? (
                                <span className="text-xs text-red-600">{order.deliveryLastError}</span>
                              ) : (
                                <span className="text-xs text-neutral-400">Not sent</span>
                              )}
                            </TableCell>
                            <TableCell className="py-4">
                              <span className="px-2.5 py-1 text-xs font-bold rounded-lg bg-neutral-100 text-neutral-700">
                                {order.status}
                              </span>
                            </TableCell>
                            <TableCell className="text-slate-700 py-4">
                              {formatCurrency(order.total)}
                            </TableCell>
                            <TableCell className="py-4">
                              <div className="flex flex-wrap gap-2">
                                {!order.deliveryTrackingId ? (
                                  <Button
                                    size="sm"
                                    className="rounded-xl"
                                    disabled={busy}
                                    onClick={() => void shipToOzon(order.id)}
                                  >
                                    {busy ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <>
                                        <PackagePlus className="h-4 w-4 mr-1" />
                                        Créer colis
                                      </>
                                    )}
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="rounded-xl"
                                    disabled={busy}
                                    onClick={() => void syncOzon(order.id)}
                                  >
                                    {busy ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <>
                                        <RefreshCw className="h-4 w-4 mr-1" />
                                        Sync
                                      </>
                                    )}
                                  </Button>
                                )}
                                <Link href={`/admin/orders/${order.id}`}>
                                  <Button variant="ghost" size="sm" className="rounded-xl">
                                    View
                                  </Button>
                                </Link>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bons" className="mt-0 space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
            <CardHeader className="px-8 pt-8">
              <CardTitle className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <FileText className="h-6 w-6" />
                Bon de livraison (Ozon)
              </CardTitle>
              <CardDescription className="text-neutral-400 font-medium">
                Select colis with tracking, create a BL on Ozon, then open the PDF. Missing colis can be created in one
                click.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-8 pb-8 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={selectAllWithTracking}
                  disabled={withTracking.length === 0}
                >
                  Select all with tracking ({withTracking.length})
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => setSelectedIds([])}
                >
                  Clear
                </Button>
                <span className="text-sm text-neutral-500">
                  {selectedIds.length} selected
                  {withoutTracking.length > 0
                    ? ` · ${withoutTracking.length} without colis`
                    : ''}
                </span>
              </div>

              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-neutral-500" />
                </div>
              ) : (
                <div className="rounded-2xl border border-neutral-100 overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-transparent border-b border-neutral-100 hover:bg-transparent">
                        <TableHead className="w-12 py-3" />
                        <TableHead className="font-bold text-neutral-400 py-3">Order</TableHead>
                        <TableHead className="font-bold text-neutral-400 py-3">Customer</TableHead>
                        <TableHead className="font-bold text-neutral-400 py-3">Tracking</TableHead>
                        <TableHead className="font-bold text-neutral-400 py-3">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orders.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-10 text-neutral-500">
                            No orders — confirm orders first, then create colis.
                          </TableCell>
                        </TableRow>
                      ) : (
                        orders.map((order) => (
                          <TableRow key={order.id} className="border-b border-neutral-50">
                            <TableCell className="py-3">
                              <Checkbox
                                checked={selectedIds.includes(order.id)}
                                onCheckedChange={() => toggleSelect(order.id)}
                              />
                            </TableCell>
                            <TableCell className="font-bold text-slate-800 py-3">
                              {order.orderNumber}
                            </TableCell>
                            <TableCell className="text-slate-700 py-3">
                              {order.customer?.fullName}
                            </TableCell>
                            <TableCell className="font-mono text-xs py-3">
                              {order.deliveryTrackingId || (
                                <span className="text-amber-600 font-sans">No colis</span>
                              )}
                            </TableCell>
                            <TableCell className="py-3 text-sm text-neutral-600">
                              {order.status}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Button
                  className="rounded-xl"
                  disabled={blBusy || selectedIds.length === 0}
                  onClick={() => void createBon(false)}
                >
                  {blBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <FileText className="h-4 w-4 mr-2" />
                  )}
                  Créer BL
                </Button>
                <Button
                  variant="outline"
                  className="rounded-xl"
                  disabled={blBusy || selectedIds.length === 0}
                  onClick={() => void createBon(true)}
                >
                  {blBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <PackagePlus className="h-4 w-4 mr-2" />
                  )}
                  Créer colis + BL
                </Button>
              </div>

              <details className="rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4">
                <summary className="text-sm font-medium text-slate-700 cursor-pointer">
                  Manual tracking numbers
                </summary>
                <p className="text-xs text-neutral-500 mt-2 mb-2">
                  Create a BL from tracking IDs (one per line). Store must be selected in the header.
                </p>
                <Textarea
                  value={manualTracks}
                  onChange={(e) => setManualTracks(e.target.value)}
                  rows={3}
                  placeholder="ORD-001&#10;ORD-002"
                  className="font-mono text-sm mb-2"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                  disabled={blBusy}
                  onClick={() => void createManualBon()}
                >
                  Créer BL (manual)
                </Button>
              </details>
            </CardContent>
          </Card>

          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
            <CardHeader className="px-8 pt-8">
              <CardTitle className="text-xl font-bold text-slate-800">
                Historique des bons
              </CardTitle>
              <CardDescription className="text-neutral-400 font-medium">
                Saved BLs with Ozon PDF links
              </CardDescription>
            </CardHeader>
            <CardContent className="px-8 pb-8">
              {notes.length === 0 ? (
                <p className="text-center py-10 text-neutral-500 font-medium">
                  No bons yet. Create one above.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-transparent border-b border-neutral-100 hover:bg-transparent">
                      <TableHead className="font-bold text-neutral-400 py-3">Ref</TableHead>
                      <TableHead className="font-bold text-neutral-400 py-3">Date</TableHead>
                      <TableHead className="font-bold text-neutral-400 py-3">Colis</TableHead>
                      <TableHead className="font-bold text-neutral-400 py-3">PDFs</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {notes.map((note) => (
                      <TableRow key={note.id} className="border-b border-neutral-50">
                        <TableCell className="font-mono text-sm font-bold text-slate-800 py-4">
                          {note.ref}
                          {note.parcels?.length > 0 && (
                            <span className="block text-xs font-sans font-normal text-neutral-500 mt-1">
                              {note.parcels
                                .map((p) => p.orderNumber || p.trackingNumber)
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-slate-600 py-4 text-sm">
                          {note.createdAt
                            ? new Date(note.createdAt).toLocaleString()
                            : '—'}
                        </TableCell>
                        <TableCell className="py-4">{note.parcelCount}</TableCell>
                        <TableCell className="py-4">
                          <div className="flex flex-wrap gap-2">
                            <a
                              href={note.pdfStandard}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button size="sm" variant="outline" className="rounded-xl">
                                <ExternalLink className="h-3.5 w-3.5 mr-1" />
                                BL PDF
                              </Button>
                            </a>
                            <a
                              href={note.pdfTicketsA4}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button size="sm" variant="ghost" className="rounded-xl">
                                Tickets A4
                              </Button>
                            </a>
                            <a
                              href={note.pdfTickets10cm}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button size="sm" variant="ghost" className="rounded-xl">
                                10cm
                              </Button>
                            </a>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
