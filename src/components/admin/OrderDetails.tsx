'use client'

import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRouter } from 'next/navigation'
import { Calendar, Clock, Plus, AlertTriangle, Search, Edit, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useCurrency } from '@/hooks/use-currency'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { getFrenchOzonCityOptions } from '@/lib/ozon-city-options'
import { toast } from 'sonner'

interface OrderItem {
  id: string
  quantity: number
  priceInt: number
  originalPriceInt: number | null
  subtotal: number
  notes: string | null
  product: {
    id: string
    title: string
    minPriceInt: number | null
  }
  variant?: {
    id: string
    name: string
  } | null
}

interface Product {
  id: string
  title: string
  priceInt: number
  minPriceInt: number | null
  stockQty: number
  status: string
  variants?: Array<{
    id: string
    name: string
    priceInt: number
    stockQty: number
  }>
}

interface Warehouse {
  id: string
  name: string
  country: string
  city: string
  isActive: boolean
}

interface Order {
  id: string
  orderNumber: string
  status: string
  source: string
  subtotal: number
  deliveryFee: number
  total: number
  notes: string | null
  statusNotes: Record<string, string> | null
  callbackTime: string | null
  warehouseId: string | null
  warehouse: {
    id: string
    name: string
  } | null
  createdAt: string
  customer: {
    id: string
    fullName: string
    phone: string
    city: string
    address1: string
    address2: string
    notes: string | null
  }
  items: OrderItem[]
  tenant: {
    name: string
  }
}

export function OrderDetails({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { formatCurrency, symbol } = useCurrency()
  const cityOptions = useMemo(() => getFrenchOzonCityOptions(), [])
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [updating, setUpdating] = useState(false)
  
  // Form state
  const [newStatus, setNewStatus] = useState('')
  const [selectedWarehouse, setSelectedWarehouse] = useState('')
  const [callbackTime, setCallbackTime] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [generalNotes, setGeneralNotes] = useState('')
  const [deliveryFeeMajor, setDeliveryFeeMajor] = useState('0')
  
  // Customer edit state
  const [isEditingCustomer, setIsEditingCustomer] = useState(false)
  const [customerData, setCustomerData] = useState({
    fullName: '',
    phone: '',
    city: '',
    address1: '',
    address2: '',
    notes: '',
  })

  // Upsell state
  const [showAddProduct, setShowAddProduct] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [selectedVariant, setSelectedVariant] = useState<string>('')
  const [upsellQuantity, setUpsellQuantity] = useState(1)
  const [upsellPrice, setUpsellPrice] = useState('')
  const [upsellNotes, setUpsellNotes] = useState('')
  const [addingItem, setAddingItem] = useState(false)

  // Edit item state
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editQuantity, setEditQuantity] = useState(1)
  const [editPrice, setEditPrice] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [updatingItem, setUpdatingItem] = useState(false)
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null)

  useEffect(() => {
    fetchOrder()
    fetchWarehouses()
    fetchProducts()
  }, [orderId])

  const fetchOrder = async () => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`)
      const data = await res.json()
      if (data.order) {
        const orderData = data.order
        setOrder(orderData)
        setNewStatus(orderData.status)
        setSelectedWarehouse(orderData.warehouseId || '')
        setCallbackTime(orderData.callbackTime ? new Date(orderData.callbackTime).toISOString().slice(0, 16) : '')
        setGeneralNotes(orderData.notes || '')
        setDeliveryFeeMajor(((orderData.deliveryFee || 0) / 100).toFixed(2))
        
        // Set status note for current status
        const statusNotes = orderData.statusNotes || {}
        setStatusNote(statusNotes[orderData.status] || '')
        
        // Set customer data
        setCustomerData({
          fullName: orderData.customer.fullName,
          phone: orderData.customer.phone,
          city: orderData.customer.city || '',
          address1: orderData.customer.address1,
          address2: orderData.customer.address2 || '',
          notes: orderData.customer.notes || '',
        })
      }
    } catch (error) {
      console.error('Failed to fetch order:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchWarehouses = async () => {
    try {
      const res = await fetch('/api/admin/warehouses')
      const data = await res.json()
      if (data.warehouses) {
        setWarehouses(data.warehouses.filter((w: Warehouse) => w.isActive))
      }
    } catch (error) {
      console.error('Failed to fetch warehouses:', error)
    }
  }

  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/admin/products?limit=1000')
      const data = await res.json()
      if (data.products) {
        // Filter to only show ACTIVE products for upsells
        setProducts(data.products.filter((p: Product) => p.status === 'ACTIVE'))
      }
    } catch (error) {
      console.error('Failed to fetch products:', error)
    }
  }

  const handleConfirm = async () => {
    if (!selectedWarehouse) {
      alert('Please select a warehouse to confirm the order')
      return
    }

    setUpdating(true)
    try {
      const statusNotes: Record<string, string> = {}
      if (statusNote) {
        statusNotes.CONFIRMED = statusNote
      }
      
      const res = await fetch(`/api/admin/orders/${orderId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          warehouseId: selectedWarehouse,
          callbackTime: callbackTime || null,
          notes: generalNotes,
          statusNotes,
          customer: isEditingCustomer ? customerData : undefined,
        }),
      })
      
      if (res.ok) {
        router.refresh()
        fetchOrder()
        setIsEditingCustomer(false)
        alert('Order confirmed successfully!')
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to confirm order')
      }
    } catch (error) {
      console.error('Failed to confirm order:', error)
      alert('Failed to confirm order')
    } finally {
      setUpdating(false)
    }
  }

  const handleStatusUpdate = async () => {
    setUpdating(true)
    try {
      const statusNotes: Record<string, string> = {}
      if (statusNote) {
        statusNotes[newStatus] = statusNote
      }
      
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status: newStatus,
          notes: generalNotes,
          statusNotes,
        }),
      })
      if (res.ok) {
        router.refresh()
        fetchOrder()
        alert('Status updated successfully!')
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to update status')
      }
    } catch (error) {
      console.error('Failed to update status:', error)
      alert('Failed to update status')
    } finally {
      setUpdating(false)
    }
  }

  const canEditOrder =
    !!order && !['DELIVERED', 'RETURNED'].includes(order.status)

  const handleSaveCustomer = async () => {
    const address = customerData.address1.trim()
    if (address.length > 0 && address.length < 10) {
      toast.error('Address must be at least 10 characters for Ozon delivery')
      return
    }
    if (!customerData.fullName.trim() || !customerData.phone.trim()) {
      toast.error('Full name and phone are required')
      return
    }

    setUpdating(true)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: {
            fullName: customerData.fullName.trim(),
            phone: customerData.phone.trim(),
            city: customerData.city.trim() || undefined,
            address1: customerData.address1.trim(),
            address2: customerData.address2.trim() || undefined,
            notes: customerData.notes.trim() || undefined,
          },
          notes: generalNotes,
          warehouseId: selectedWarehouse || undefined,
          callbackTime: callbackTime || null,
          deliveryFee: parseFloat(deliveryFeeMajor) || 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      setIsEditingCustomer(false)
      await fetchOrder()
      router.refresh()
      toast.success('Order updated')
    } catch (error) {
      console.error('Failed to save order:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to save order')
    } finally {
      setUpdating(false)
    }
  }

  const handleAddProduct = async () => {
    if (!selectedProduct) {
      alert('Please select a product')
      return
    }

    const price = parseFloat(upsellPrice) * 100
    if (isNaN(price) || price <= 0) {
      alert('Please enter a valid price')
      return
    }

    setAddingItem(true)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProduct.id,
          variantId: selectedVariant || undefined,
          quantity: upsellQuantity,
          priceInt: Math.round(price),
          notes: upsellNotes || undefined,
        }),
      })

      const data = await res.json()
      if (res.ok) {
        router.refresh()
        fetchOrder()
        setShowAddProduct(false)
        setSelectedProduct(null)
        setSelectedVariant('')
        setUpsellQuantity(1)
        setUpsellPrice('')
        setUpsellNotes('')
        if (data.warning) {
          alert(`Item added. ${data.warning}`)
        } else {
          alert('Product added to order successfully!')
        }
      } else {
        alert(data.error || 'Failed to add product')
      }
    } catch (error) {
      console.error('Failed to add product:', error)
      alert('Failed to add product')
    } finally {
      setAddingItem(false)
    }
  }

  const filteredProducts = products.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getProductPrice = (product: Product) => {
    if (selectedVariant) {
      const variant = product.variants?.find((v) => v.id === selectedVariant)
      return variant ? variant.priceInt : product.priceInt
    }
    return product.priceInt
  }

  const getProductMinPrice = (product: Product) => {
    return product.minPriceInt || 0
  }

  const handleProductSelect = (product: Product) => {
    setSelectedProduct(product)
    setSelectedVariant('')
    const basePrice = product.priceInt / 100
    const minPrice = (product.minPriceInt || product.priceInt) / 100
    setUpsellPrice(minPrice.toString())
  }

  const handleEditItem = (item: OrderItem) => {
    setEditingItemId(item.id)
    setEditQuantity(item.quantity)
    setEditPrice((item.priceInt / 100).toFixed(2))
    setEditNotes(item.notes || '')
  }

  const handleUpdateItem = async (itemId: string) => {
    const price = parseFloat(editPrice) * 100
    if (isNaN(price) || price <= 0) {
      alert('Please enter a valid price')
      return
    }

    setUpdatingItem(true)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantity: editQuantity,
          priceInt: Math.round(price),
          notes: editNotes || undefined,
        }),
      })

      const data = await res.json()
      if (res.ok) {
        router.refresh()
        fetchOrder()
        setEditingItemId(null)
        if (data.warning) {
          alert(`Item updated. ${data.warning}`)
        } else {
          alert('Item updated successfully!')
        }
      } else {
        alert(data.error || 'Failed to update item')
      }
    } catch (error) {
      console.error('Failed to update item:', error)
      alert('Failed to update item')
    } finally {
      setUpdatingItem(false)
    }
  }

  const handleDeleteItem = async (itemId: string) => {
    if (!confirm('Are you sure you want to remove this item from the order?')) {
      return
    }

    setDeletingItemId(itemId)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/items/${itemId}`, {
        method: 'DELETE',
      })

      if (res.ok) {
        router.refresh()
        fetchOrder()
        alert('Item removed successfully!')
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to remove item')
      }
    } catch (error) {
      console.error('Failed to remove item:', error)
      alert('Failed to remove item')
    } finally {
      setDeletingItemId(null)
    }
  }

  if (loading) {
    return <div>Loading order details...</div>
  }

  if (!order) {
    return <div>Order not found</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Order {order.orderNumber}</h1>
        <Button variant="outline" onClick={() => router.back()}>
          Back to Orders
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Order Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Status</Label>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className={cn(
                  'inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold',
                  newStatus === 'DELIVERED' && 'text-[#6FC88B] bg-[#EDFAF1]',
                  (newStatus === 'CONFIRMED' || newStatus === 'SHIPPED') && 'text-[#6F7AF8] bg-[#F0F2FF]',
                  (newStatus === 'LEAD' || newStatus === 'REFUSED' || newStatus === 'RETURNED') && 'text-[#E47777] bg-[#FFF3F3]'
                )}>
                  {newStatus === 'LEAD' && 'Lead'}
                  {newStatus === 'CONFIRMED' && 'Confirmed'}
                  {newStatus === 'SHIPPED' && 'Shipped'}
                  {newStatus === 'DELIVERED' && 'Delivered'}
                  {newStatus === 'REFUSED' && 'Refused'}
                  {newStatus === 'RETURNED' && 'Returned'}
                </span>
              </div>
              <div className="mt-3">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm"
                >
                  <option value="LEAD">Lead</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="REFUSED">Refused</option>
                  <option value="RETURNED">Returned</option>
                </select>
              </div>
            </div>
            
            {/* Status Notes */}
            <div>
              <Label>Notes for {newStatus} Status</Label>
              <Textarea
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder={`Add notes for ${newStatus} status...`}
                className="mt-1"
                rows={3}
              />
            </div>

            {/* General Notes */}
            <div>
              <Label>General Notes</Label>
              <Textarea
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                placeholder="Add general notes..."
                className="mt-1"
                rows={2}
              />
            </div>

            {/* Warehouse Selection */}
            {canEditOrder && (
              <div>
                <Label>
                  Warehouse
                  {order.status === 'LEAD' ? ' * (Required for confirmation)' : ''}
                </Label>
                <Select value={selectedWarehouse} onValueChange={setSelectedWarehouse}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name} - {warehouse.city}, {warehouse.country}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Show current warehouse when not editable */}
            {!canEditOrder && order.warehouse && (
              <div>
                <Label>Assigned Warehouse</Label>
                <p className="mt-1">{order.warehouse.name}</p>
              </div>
            )}

            {/* Callback Time */}
            <div>
              <Label>Callback Time (Rappel)</Label>
              <div className="mt-1 flex items-center gap-2">
                <Input
                  type="datetime-local"
                  value={callbackTime}
                  onChange={(e) => setCallbackTime(e.target.value)}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCallbackTime('')}
                  title="Clear callback time"
                >
                  <Clock className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Set a callback time for "Pas de réponse" or "Rappel"
              </p>
            </div>

            <div>
              <Label>Brand</Label>
              <p className="mt-1">{order.tenant.name}</p>
            </div>
            <div>
              <Label>Source</Label>
              <p className="mt-1">{order.source || 'N/A'}</p>
            </div>
            <div>
              <Label>Created</Label>
              <p className="mt-1">{new Date(order.createdAt).toLocaleString()}</p>
            </div>
            
            {order.status === 'LEAD' && (
              <Button 
                onClick={handleConfirm} 
                className="w-full"
                disabled={!selectedWarehouse || updating}
              >
                {updating ? 'Confirming...' : 'Confirm Order'}
              </Button>
            )}
            {canEditOrder && order.status !== 'LEAD' && (
              <Button
                onClick={handleSaveCustomer}
                variant="outline"
                className="w-full"
                disabled={updating}
              >
                {updating ? 'Saving...' : 'Save Order Changes'}
              </Button>
            )}
            {newStatus !== order.status && (
              <Button
                onClick={handleStatusUpdate}
                disabled={updating}
                className="w-full"
              >
                {updating ? 'Updating...' : 'Update Status'}
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Customer Information</CardTitle>
              {canEditOrder && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingCustomer(!isEditingCustomer)}
                >
                  {isEditingCustomer ? 'Cancel Edit' : 'Edit'}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {isEditingCustomer ? (
              <>
                <div>
                  <Label>Full Name</Label>
                  <Input
                    value={customerData.fullName}
                    onChange={(e) => setCustomerData({ ...customerData, fullName: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input
                    value={customerData.phone}
                    onChange={(e) => setCustomerData({ ...customerData, phone: e.target.value })}
                    className="mt-1"
                    placeholder="0612345678"
                  />
                </div>
                <div>
                  <Label>City</Label>
                  <div className="mt-1">
                    <SearchableSelect
                      value={customerData.city}
                      onValueChange={(city) => setCustomerData({ ...customerData, city })}
                      options={cityOptions}
                      placeholder="Search city..."
                      searchPlaceholder="Type city name..."
                      emptyText="No city found"
                    />
                  </div>
                </div>
                <div>
                  <Label>Address (min. 10 characters for Ozon)</Label>
                  <Input
                    value={customerData.address1}
                    onChange={(e) => setCustomerData({ ...customerData, address1: e.target.value })}
                    className="mt-1"
                    placeholder="Street, quartier, numéro…"
                  />
                </div>
                <div>
                  <Label>Address 2 (Optional)</Label>
                  <Input
                    value={customerData.address2}
                    onChange={(e) => setCustomerData({ ...customerData, address2: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Customer Notes</Label>
                  <Textarea
                    value={customerData.notes}
                    onChange={(e) => setCustomerData({ ...customerData, notes: e.target.value })}
                    className="mt-1"
                    rows={2}
                  />
                </div>
                <Button
                  onClick={handleSaveCustomer}
                  className="w-full"
                  disabled={updating}
                >
                  {updating ? 'Saving...' : 'Save Customer'}
                </Button>
              </>
            ) : (
              <>
                <div>
                  <Label>Full Name</Label>
                  <p className="mt-1">{order.customer.fullName}</p>
                </div>
                <div>
                  <Label>Phone</Label>
                  <p className="mt-1">{order.customer.phone}</p>
                </div>
                <div>
                  <Label>City</Label>
                  <p className="mt-1">{order.customer.city || 'N/A'}</p>
                </div>
                <div>
                  <Label>Address</Label>
                  <p className="mt-1">{order.customer.address1}</p>
                  {order.customer.address2 && (
                    <p className="mt-1">{order.customer.address2}</p>
                  )}
                </div>
                {order.customer.notes && (
                  <div>
                    <Label>Customer Notes</Label>
                    <p className="mt-1">{order.customer.notes}</p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Order Items</CardTitle>
              {['LEAD', 'CONFIRMED'].includes(order.status) && (
                <Dialog open={showAddProduct} onOpenChange={setShowAddProduct}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Product (Upsell)
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Add Product to Order</DialogTitle>
                      <DialogDescription>
                        Search and select a product to add to this order. You can set a custom price below the minimum.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 mt-4">
                      {/* Search */}
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search products..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>

                      {/* Product List */}
                      {!selectedProduct ? (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {filteredProducts.length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center py-4">
                              No products found
                            </p>
                          ) : (
                            filteredProducts.map((product) => (
                              <div
                                key={product.id}
                                onClick={() => handleProductSelect(product)}
                                className="p-3 border rounded-lg cursor-pointer hover:bg-accent transition-colors"
                              >
                                <div className="flex justify-between items-start">
                                  <div>
                                    <p className="font-medium">{product.title}</p>
                                    <p className="text-sm text-muted-foreground">
                                      Price: {formatCurrency(product.priceInt)}
                                      {product.minPriceInt && (
                                        <span className="ml-2 text-orange-600">
                                          Min: {formatCurrency(product.minPriceInt)}
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Stock: {product.stockQty}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {/* Selected Product Info */}
                          <div className="p-4 border rounded-lg bg-accent">
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <p className="font-medium">{selectedProduct.title}</p>
                                <p className="text-sm text-muted-foreground">
                                  Original Price: {formatCurrency(getProductPrice(selectedProduct))}
                                </p>
                                {selectedProduct.minPriceInt && (
                                  <p className="text-sm font-medium text-orange-600">
                                    Minimum Price: {formatCurrency(selectedProduct.minPriceInt)}
                                  </p>
                                )}
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedProduct(null)
                                  setSelectedVariant('')
                                  setUpsellPrice('')
                                }}
                              >
                                Change
                              </Button>
                            </div>
                          </div>

                          {/* Variant Selection */}
                          {selectedProduct.variants && selectedProduct.variants.length > 0 && (
                            <div>
                              <Label>Variant</Label>
                              <Select value={selectedVariant} onValueChange={(value) => {
                                setSelectedVariant(value)
                                const variant = selectedProduct.variants?.find((v) => v.id === value)
                                if (variant) {
                                  const minPrice = (selectedProduct.minPriceInt || variant.priceInt) / 100
                                  setUpsellPrice(minPrice.toString())
                                }
                              }}>
                                <SelectTrigger className="mt-1">
                                  <SelectValue placeholder="Select variant (optional)" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="">Base Product</SelectItem>
                                  {selectedProduct.variants.map((variant) => (
                                    <SelectItem key={variant.id} value={variant.id}>
                                      {variant.name} - {formatCurrency(variant.priceInt)}
                                      {variant.stockQty > 0 && ` (Stock: ${variant.stockQty})`}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}

                          {/* Quantity */}
                          <div>
                            <Label>Quantity</Label>
                            <Input
                              type="number"
                              min="1"
                              value={upsellQuantity}
                              onChange={(e) => setUpsellQuantity(parseInt(e.target.value) || 1)}
                              className="mt-1"
                            />
                          </div>

                          {/* Price */}
                          <div>
                            <Label>Price ({symbol}) *</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={upsellPrice}
                              onChange={(e) => setUpsellPrice(e.target.value)}
                              className="mt-1"
                            />
                            {selectedProduct.minPriceInt && parseFloat(upsellPrice) * 100 < selectedProduct.minPriceInt && (
                              <div className="mt-2 p-2 bg-orange-50 border border-orange-200 rounded text-sm text-orange-800 flex items-start gap-2">
                                <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                                <div>
                                  <p className="font-medium">Price below minimum</p>
                                  <p className="text-xs">
                                    Minimum price: {formatCurrency(selectedProduct.minPriceInt)}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Notes */}
                          <div>
                            <Label>Notes (optional)</Label>
                            <Textarea
                              value={upsellNotes}
                              onChange={(e) => setUpsellNotes(e.target.value)}
                              placeholder="Add notes about this upsell..."
                              className="mt-1"
                              rows={2}
                            />
                          </div>

                          {/* Add Button */}
                          <Button
                            onClick={handleAddProduct}
                            disabled={addingItem || !upsellPrice}
                            className="w-full"
                          >
                            {addingItem ? 'Adding...' : 'Add to Order'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {order.items.map((item) => (
                <div key={item.id} className="border-b pb-4">
                  {editingItemId === item.id ? (
                    <div className="space-y-3">
                      <div>
                        <Label>Product</Label>
                        <p className="text-sm font-medium mt-1">{item.product.title}</p>
                        {item.variant && (
                          <p className="text-xs text-muted-foreground">Variant: {item.variant.name}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label>Quantity</Label>
                          <Input
                            type="number"
                            min="1"
                            value={editQuantity}
                            onChange={(e) => setEditQuantity(parseInt(e.target.value) || 1)}
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label>Price ({symbol}) *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                            className="mt-1"
                          />
                          {item.product.minPriceInt && parseFloat(editPrice) * 100 < item.product.minPriceInt && (
                            <div className="mt-2 p-2 bg-orange-50 border border-orange-200 rounded text-sm text-orange-800 flex items-start gap-2">
                              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                              <div>
                                <p className="font-medium">Price below minimum</p>
                                <p className="text-xs">
                                  Minimum price: {formatCurrency(item.product.minPriceInt)}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <div>
                        <Label>Notes (optional)</Label>
                        <Textarea
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Add notes about price change..."
                          className="mt-1"
                          rows={2}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleUpdateItem(item.id)}
                          disabled={updatingItem}
                          size="sm"
                        >
                          {updatingItem ? 'Saving...' : 'Save'}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setEditingItemId(null)
                            setEditPrice('')
                            setEditQuantity(1)
                            setEditNotes('')
                          }}
                          size="sm"
                          disabled={updatingItem}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium">{item.product.title}</p>
                        {item.variant && (
                          <p className="text-xs text-muted-foreground">Variant: {item.variant.name}</p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          Quantity: {item.quantity} × {formatCurrency(item.priceInt)}
                        </p>
                        {item.originalPriceInt && item.originalPriceInt !== item.priceInt && (
                          <p className="text-xs text-orange-600">
                            Original: {formatCurrency(item.originalPriceInt)}
                          </p>
                        )}
                        {item.notes && (
                          <p className="text-xs text-muted-foreground italic mt-1">{item.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{formatCurrency(item.subtotal)}</p>
                        {['LEAD', 'CONFIRMED'].includes(order.status) && (
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditItem(item)}
                              title="Edit item"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteItem(item.id)}
                              disabled={deletingItemId === item.id}
                              title="Remove item"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              <div className="space-y-2 pt-4">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(order.subtotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span>Extra livraison</span>
                  {['LEAD', 'CONFIRMED'].includes(order.status) ? (
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      className="h-8 w-28 text-right"
                      value={deliveryFeeMajor}
                      onChange={(e) => setDeliveryFeeMajor(e.target.value)}
                      onBlur={async () => {
                        const next = Math.round((parseFloat(deliveryFeeMajor) || 0) * 100)
                        if (next === (order.deliveryFee || 0)) return
                        try {
                          const res = await fetch(`/api/admin/orders/${orderId}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              deliveryFee: parseFloat(deliveryFeeMajor) || 0,
                            }),
                          })
                          const data = await res.json()
                          if (!res.ok) throw new Error(data.error || 'Failed')
                          await fetchOrder()
                          toast.success('Extra livraison updated')
                        } catch (e: unknown) {
                          toast.error(e instanceof Error ? e.message : 'Failed')
                          setDeliveryFeeMajor(((order.deliveryFee || 0) / 100).toFixed(2))
                        }
                      }}
                    />
                  ) : (
                    <span>{formatCurrency(order.deliveryFee)}</span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Usually 0 — delivery is included in product price. Add only if there is an extra.
                </p>
                <div className="flex justify-between font-bold text-lg border-t pt-2">
                  <span>Total</span>
                  <span>
                    {formatCurrency(
                      order.subtotal +
                        Math.round((parseFloat(deliveryFeeMajor) || 0) * 100)
                    )}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
