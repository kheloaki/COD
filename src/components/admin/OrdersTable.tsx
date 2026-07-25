'use client'

import { useEffect, useState } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import Link from 'next/link'
import { getTenantSelection } from '@/lib/tenant-client'
import { ArrowUpDown, Search, Filter, MoreVertical, FileText, MessageCircle, Plus } from 'lucide-react'
import { useCurrency } from '@/hooks/use-currency'

interface Order {
  id: string
  orderNumber: string
  status: string
  total: number
  createdAt: string
  source: string | null
  ozonLastStatusLabel?: string | null
  trackingNumber?: string | null
  customer: {
    fullName: string
    phone: string
    city?: string | null
  }
  items?: Array<{
    quantity: number
    product: {
      title: string
    }
  }>
}

// Status pill design: In Progress (#6F7AF8/#F0F2FF), Complete (#6FC88B/#EDFAF1), Waiting (#E47777/#FFF3F3)
const getPaymentStatus = (orderStatus: string): { label: string; className: string } => {
  const statusMap: Record<string, { label: string; className: string }> = {
    LEAD: { label: 'Pending', className: 'text-[#E47777] bg-[#FFF3F3]' },
    CONFIRMED: { label: 'Success', className: 'text-[#6FC88B] bg-[#EDFAF1]' },
    SHIPPED: { label: 'Success', className: 'text-[#6FC88B] bg-[#EDFAF1]' },
    DELIVERED: { label: 'Success', className: 'text-[#6FC88B] bg-[#EDFAF1]' },
    REFUSED: { label: 'Failed', className: 'text-[#E47777] bg-[#FFF3F3]' },
    RETURNED: { label: 'Refunded', className: 'text-[#E47777] bg-[#FFF3F3]' },
  }
  return statusMap[orderStatus] || { label: 'Pending', className: 'text-[#E47777] bg-[#FFF3F3]' }
}

const getDeliveryStatus = (order: Order): { label: string; className: string } => {
  const ozon = order.ozonLastStatusLabel?.trim()
  if (ozon) {
    const lower = ozon.toLowerCase()
    if (
      lower.includes('livré') ||
      lower.includes('livre') ||
      lower.includes('delivered')
    ) {
      return { label: ozon, className: 'text-[#6FC88B] bg-[#EDFAF1]' }
    }
    if (
      lower.includes('refus') ||
      lower.includes('return') ||
      lower.includes('annul') ||
      lower.includes('échec') ||
      lower.includes('echec')
    ) {
      return { label: ozon, className: 'text-[#E47777] bg-[#FFF3F3]' }
    }
    return { label: ozon, className: 'text-[#6F7AF8] bg-[#F0F2FF]' }
  }

  const statusMap: Record<string, { label: string; className: string }> = {
    LEAD: { label: 'To confirm', className: 'text-[#E47777] bg-[#FFF3F3]' },
    CONFIRMED: { label: 'Confirmed', className: 'text-[#6F7AF8] bg-[#F0F2FF]' },
    SHIPPED: { label: 'In transit', className: 'text-[#6F7AF8] bg-[#F0F2FF]' },
    DELIVERED: { label: 'Delivered', className: 'text-[#6FC88B] bg-[#EDFAF1]' },
    REFUSED: { label: 'Refused', className: 'text-[#E47777] bg-[#FFF3F3]' },
    RETURNED: { label: 'Returned', className: 'text-[#E47777] bg-[#FFF3F3]' },
  }
  return statusMap[order.status] || { label: order.status, className: 'text-neutral-600 bg-neutral-100' }
}

export function OrdersTable() {
  const { formatCurrency } = useCurrency()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('all')
  const [page, setPage] = useState(1)
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set())
  const [selectAll, setSelectAll] = useState(false)

  useEffect(() => {
    fetchOrders()
    const onTenant = () => {
      setPage(1)
      fetchOrders()
    }
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [activeTab, page])

  const fetchOrders = async () => {
    setLoading(true)
    const params = new URLSearchParams({
      page: page.toString(),
      limit: '20',
    })

    try {
      const sel = getTenantSelection()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      const res = await fetch(`/api/admin/orders?${params}`)
      const data = await res.json()
      let fetchedOrders = data.orders || []
      
      // Client-side filtering for tabs
      if (activeTab === 'unfulfilled') {
        fetchedOrders = fetchedOrders.filter((o: Order) =>
          ['CONFIRMED', 'SHIPPED'].includes(o.status)
        )
      } else if (activeTab === 'unpaid') {
        fetchedOrders = fetchedOrders.filter((o: Order) => 
          o.status === 'LEAD'
        )
      } else if (activeTab === 'open') {
        fetchedOrders = fetchedOrders.filter((o: Order) => 
          ['LEAD', 'CONFIRMED', 'SHIPPED'].includes(o.status)
        )
      } else if (activeTab === 'closed') {
        fetchedOrders = fetchedOrders.filter((o: Order) => 
          ['DELIVERED', 'REFUSED', 'RETURNED'].includes(o.status)
        )
      }
      
      setOrders(fetchedOrders)
    } catch (error) {
      console.error('Failed to fetch orders:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${date.getDate()} ${months[date.getMonth()]}, ${date.getFullYear()}`
  }


  const getTotalItems = (order: Order) => {
    if (!order.items) return '0 items'
    const total = order.items.reduce((sum, item) => sum + item.quantity, 0)
    return `${total} ${total === 1 ? 'item' : 'items'}`
  }

  const toggleOrderSelection = (orderId: string) => {
    setSelectedOrders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(orderId)) {
        newSet.delete(orderId)
      } else {
        newSet.add(orderId)
      }
      setSelectAll(newSet.size === orders.length && orders.length > 0)
      return newSet
    })
  }

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelectedOrders(new Set())
    } else {
      setSelectedOrders(new Set(orders.map(o => o.id)))
    }
    setSelectAll(!selectAll)
  }

  if (loading) {
    return <div className="text-center py-8 text-neutral-500 font-medium">Loading orders...</div>
  }

  return (
    <div className="bg-white rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex items-center justify-between px-8 pt-8 pb-4 border-b border-neutral-100">
          <TabsList className="bg-neutral-50 p-1 rounded-2xl border border-neutral-100 h-auto">
            <TabsTrigger 
              value="all" 
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              All
            </TabsTrigger>
            <TabsTrigger 
              value="unfulfilled"
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              In delivery
            </TabsTrigger>
            <TabsTrigger 
              value="unpaid"
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              Unpaid
            </TabsTrigger>
            <TabsTrigger 
              value="open"
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              Open
            </TabsTrigger>
            <TabsTrigger 
              value="closed"
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              Closed
            </TabsTrigger>
            <Button variant="ghost" size="sm" className="ml-2 rounded-xl text-slate-700 hover:bg-neutral-100 font-semibold">
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </TabsList>

          {/* Table Actions */}
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <Search className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <Filter className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <ArrowUpDown className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <TabsContent value={activeTab} className="mt-0 p-8">
          <div className="rounded-2xl border border-neutral-100 overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-transparent hover:bg-transparent border-b border-neutral-100">
                    <TableHead className="w-12 py-4">
                      <Checkbox 
                        checked={selectAll}
                        onCheckedChange={toggleSelectAll}
                        className="border-neutral-300"
                      />
                    </TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Order</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">
                      <div className="flex items-center gap-1">
                        Date
                        <ArrowUpDown className="h-4 w-4 text-neutral-400" />
                      </div>
                    </TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Customer</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Source</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Payment</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Total</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Delivery</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Items</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Delivery status</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={11} className="text-center py-8 text-neutral-500 font-medium">
                        No orders found
                      </TableCell>
                    </TableRow>
                  ) : (
                    orders.map((order) => {
                      const paymentStatus = getPaymentStatus(order.status)
                      const deliveryStatus = getDeliveryStatus(order)
                      return (
                        <TableRow key={order.id} className="hover:bg-neutral-50/50 border-b border-neutral-50">
                          <TableCell className="py-4">
                            <Checkbox 
                              checked={selectedOrders.has(order.id)}
                              onCheckedChange={() => toggleOrderSelection(order.id)}
                              className="border-neutral-300"
                            />
                          </TableCell>
                          <TableCell className="py-4">
                            <span className="font-bold text-slate-800">#{order.orderNumber}</span>
                          </TableCell>
                          <TableCell className="text-slate-700 py-4">{formatDate(order.createdAt)}</TableCell>
                          <TableCell className="text-slate-800 py-4">{order.customer.fullName}</TableCell>
                          <TableCell className="py-4">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 capitalize">
                              {order.source ? order.source.replace('_', ' ') : 'N/A'}
                            </span>
                          </TableCell>
                          <TableCell className="py-4">
                            <span className={`inline-flex items-center rounded-full px-3 py-1.5 text-sm font-semibold ${paymentStatus.className}`}>
                              {paymentStatus.label}
                            </span>
                          </TableCell>
                          <TableCell className="font-bold text-slate-800 py-4">{formatCurrency(order.total)}</TableCell>
                          <TableCell className="text-slate-700 py-4">
                            {order.customer.city || '—'}
                          </TableCell>
                          <TableCell className="text-slate-800 py-4">{getTotalItems(order)}</TableCell>
                          <TableCell className="py-4">
                            <span
                              className={`inline-flex max-w-[180px] items-center truncate rounded-full px-3 py-1.5 text-sm font-semibold ${deliveryStatus.className}`}
                              title={deliveryStatus.label}
                            >
                              {deliveryStatus.label}
                            </span>
                          </TableCell>
                          <TableCell className="py-4">
                            <div className="flex items-center gap-2">
                              <Link href={`/admin/orders/${order.id}`}>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-slate-600">
                                  <FileText className="h-4 w-4" />
                                </Button>
                              </Link>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-slate-600">
                                <MessageCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
