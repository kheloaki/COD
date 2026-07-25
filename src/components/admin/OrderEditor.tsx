'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Save, Plus, Trash2 } from 'lucide-react'
import { getTenantSelection } from '@/lib/tenant-client'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface Product {
  id: string
  title: string
  priceInt: number
  stockQty: number
  variants?: Array<{
    id: string
    name: string
    priceInt: number
    stockQty: number
    sku?: string | null
  }>
}

interface OrderItem {
  productId: string
  variantId?: string
  quantity: number
  product?: Product
}

export function OrderEditor() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [items, setItems] = useState<OrderItem[]>([])
  const [me, setMe] = useState<{ role: string; tenantId: string | null } | null>(null)
  const [tenants, setTenants] = useState<Array<{ id: string; name: string }>>([])
  const [error, setError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    customer: {
      fullName: '',
      phone: '',
      city: '',
      address1: '',
      address2: '',
      notes: '',
    },
    deliveryFee: 0,
    notes: '',
    source: 'website',
    tenantId: '',
  })

  useEffect(() => {
    fetchUserInfo()
    fetchProducts()
  }, [])

  const fetchUserInfo = async () => {
    try {
      const res = await fetch('/api/admin/me')
      if (res.ok) {
        const data = await res.json()
        setMe(data.user)
        if (data.user.role === 'SUPER_ADMIN') {
          const tenantsRes = await fetch('/api/admin/tenants')
          if (tenantsRes.ok) {
            const tenantsData = await tenantsRes.json()
            setTenants(tenantsData.tenants || [])
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch user info:', error)
    }
  }

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      
      const res = await fetch(`/api/admin/products?${params}`)
      if (res.ok) {
        const data = await res.json()
        setProducts(data.products || [])
      }
    } catch (error) {
      console.error('Failed to fetch products:', error)
    } finally {
      setLoading(false)
    }
  }

  const addItem = () => {
    if (products.length === 0) return
    const product = products[0]
    setItems([
      ...items,
      {
        productId: product.id,
        variantId: product.variants?.[0]?.id,
        quantity: 1,
      },
    ])
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const updateItem = (
    index: number,
    field: 'productId' | 'variantId' | 'quantity',
    value: string | number,
  ) => {
    const newItems = [...items]
    if (field === 'productId') {
      const product = products.find((p) => p.id === value)
      newItems[index] = {
        ...newItems[index],
        productId: value as string,
        variantId: product?.variants?.[0]?.id,
      }
    } else if (field === 'variantId') {
      newItems[index] = { ...newItems[index], variantId: value as string }
    } else {
      newItems[index] = { ...newItems[index], quantity: value as number }
    }
    setItems(newItems)
  }

  const getItemProduct = (item: OrderItem) => {
    return products.find((p) => p.id === item.productId)
  }

  const getItemUnitPrice = (item: OrderItem) => {
    const product = getItemProduct(item)
    if (!product) return 0
    if (item.variantId) {
      const variant = product.variants?.find((v) => v.id === item.variantId)
      if (variant) return variant.priceInt
    }
    return product.priceInt
  }

  const calculateSubtotal = () => {
    return items.reduce((sum, item) => {
      return sum + getItemUnitPrice(item) * item.quantity
    }, 0)
  }

  const calculateTotal = () => {
    return calculateSubtotal() + formData.deliveryFee * 100
  }

  const handleSave = async () => {
    if (items.length === 0) {
      setError('Please add at least one item to the order')
      return
    }

    for (const item of items) {
      const product = getItemProduct(item)
      if (product?.variants && product.variants.length > 0 && !item.variantId) {
        setError(`Select a variant for ${product.title}`)
        return
      }
    }

    if (!formData.customer.fullName || !formData.customer.phone || !formData.customer.address1) {
      setError('Please fill in all required customer fields')
      return
    }

    // Determine tenantId
    let tenantId: string | null = null
    if (me?.role === 'SUPER_ADMIN') {
      // For SUPER_ADMIN, use selected tenant or form tenantId
      const sel = getTenantSelection()
      if (sel.mode === 'one') {
        tenantId = sel.tenantId
      } else if (formData.tenantId) {
        tenantId = formData.tenantId
      } else {
        setError('Please select a tenant to create an order')
        return
      }
    } else {
      // For non-SUPER_ADMIN, use their assigned tenant
      tenantId = me?.tenantId || null
      if (!tenantId) {
        setError('You must be assigned to a tenant to create orders')
        return
      }
    }

    setSaving(true)
    setError(null)
    try {
      const requestBody: any = {
        customer: formData.customer,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          ...(item.variantId ? { variantId: item.variantId } : {}),
        })),
        deliveryFee: formData.deliveryFee,
        notes: formData.notes,
        source: formData.source,
      }

      // Include tenantId for SUPER_ADMIN
      if (me?.role === 'SUPER_ADMIN' && tenantId) {
        requestBody.tenantId = tenantId
      }

      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      })

      if (res.ok) {
        const data = await res.json()
        router.push(`/admin/orders/${data.order.id}`)
      } else {
        const errorData = await res.json()
        setError(errorData.error || 'Failed to create order')
      }
    } catch (error) {
      console.error('Failed to create order:', error)
      setError('Failed to create order')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="text-center py-8">Loading products...</div>
  }

  const isSuperAdmin = me?.role === 'SUPER_ADMIN'
  const sel = getTenantSelection()
  const needsTenantSelection = isSuperAdmin && sel.mode === 'all' && !formData.tenantId

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <h1 className="text-3xl font-bold text-gray-900">Create Order</h1>
      </div>

      {/* Tenant Selection for SUPER_ADMIN */}
      {isSuperAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Tenant Selection</CardTitle>
            <CardDescription>Select the tenant for this order</CardDescription>
          </CardHeader>
          <CardContent>
            <div>
              <Label htmlFor="tenantId">Tenant *</Label>
              <Select
                value={formData.tenantId || (sel.mode === 'one' ? sel.tenantId : '')}
                onValueChange={(value) => setFormData({ ...formData, tenantId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a tenant" />
                </SelectTrigger>
                <SelectContent>
                  {tenants.map((tenant) => (
                    <SelectItem key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle>Customer Information</CardTitle>
            <CardDescription>Enter customer details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="source">Order Source *</Label>
              <Select
                value={formData.source}
                onValueChange={(value) => setFormData({ ...formData, source: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select order source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="website">Website</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="social_media">Social Media</SelectItem>
                  <SelectItem value="phone">Phone</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="walk_in">Walk-in</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="fullName">Full Name *</Label>
              <Input
                id="fullName"
                value={formData.customer.fullName}
                onChange={(e) => setFormData({
                  ...formData,
                  customer: { ...formData.customer, fullName: e.target.value },
                })}
                placeholder="John Doe"
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone *</Label>
              <Input
                id="phone"
                value={formData.customer.phone}
                onChange={(e) => setFormData({
                  ...formData,
                  customer: { ...formData.customer, phone: e.target.value },
                })}
                placeholder="+1234567890"
              />
            </div>
            <div>
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={formData.customer.city}
                onChange={(e) => setFormData({
                  ...formData,
                  customer: { ...formData.customer, city: e.target.value },
                })}
                placeholder="New York"
              />
            </div>
            <div>
              <Label htmlFor="address1">Address Line 1 *</Label>
              <Input
                id="address1"
                value={formData.customer.address1}
                onChange={(e) => setFormData({
                  ...formData,
                  customer: { ...formData.customer, address1: e.target.value },
                })}
                placeholder="123 Main St"
              />
            </div>
            <div>
              <Label htmlFor="address2">Address Line 2</Label>
              <Input
                id="address2"
                value={formData.customer.address2}
                onChange={(e) => setFormData({
                  ...formData,
                  customer: { ...formData.customer, address2: e.target.value },
                })}
                placeholder="Apt 4B"
              />
            </div>
            <div>
              <Label htmlFor="customerNotes">Customer Notes</Label>
              <Input
                id="customerNotes"
                value={formData.customer.notes}
                onChange={(e) => setFormData({
                  ...formData,
                  customer: { ...formData.customer, notes: e.target.value },
                })}
                placeholder="Additional notes about customer"
              />
            </div>
          </CardContent>
        </Card>

        {/* Order Items */}
        <Card>
          <CardHeader>
            <CardTitle>Order Items</CardTitle>
            <CardDescription>Add products to the order</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {items.map((item, index) => {
              const product = getItemProduct(item)
              const variants = product?.variants ?? []
              const unitPrice = getItemUnitPrice(item)
              return (
                <div key={index} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Item {index + 1}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem(index)}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                  <div>
                    <Label>Product</Label>
                    <Select
                      value={item.productId}
                      onValueChange={(value) => updateItem(index, 'productId', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select product" />
                      </SelectTrigger>
                      <SelectContent>
                        {products.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.title}
                            {p.variants && p.variants.length > 0
                              ? ` (${p.variants.length} variants)`
                              : ` — ${(p.priceInt / 100).toFixed(2)}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {variants.length > 0 && (
                    <div>
                      <Label>Variant *</Label>
                      <Select
                        value={item.variantId || ''}
                        onValueChange={(value) => updateItem(index, 'variantId', value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select variant" />
                        </SelectTrigger>
                        <SelectContent>
                          {variants.map((v) => (
                            <SelectItem key={v.id} value={v.id}>
                              {v.name} — {(v.priceInt / 100).toFixed(2)}
                              {typeof v.stockQty === 'number' ? ` (stock ${v.stockQty})` : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div>
                    <Label>Quantity</Label>
                    <Input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(index, 'quantity', parseInt(e.target.value) || 1)
                      }
                    />
                  </div>
                  {product && (
                    <div className="text-sm text-gray-600">
                      Subtotal: {((unitPrice * item.quantity) / 100).toFixed(2)}
                    </div>
                  )}
                </div>
              )
            })}
            <Button variant="outline" onClick={addItem} className="w-full">
              <Plus className="h-4 w-4 mr-2" />
              Add Item
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Order Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Order Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="sourceSummary">Order Source</Label>
            <div className="px-3 py-2 bg-neutral-50 rounded-md border border-neutral-200">
              <span className="text-sm font-medium text-gray-900 capitalize">
                {formData.source.replace('_', ' ')}
              </span>
            </div>
          </div>
          <div>
            <Label htmlFor="deliveryFee">Extra delivery (optional)</Label>
            <Input
              id="deliveryFee"
              type="number"
              step="0.01"
              min="0"
              value={formData.deliveryFee}
              onChange={(e) => setFormData({
                ...formData,
                deliveryFee: parseFloat(e.target.value) || 0,
              })}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Leave 0 if livraison is included in the product price.
            </p>
          </div>
          <div>
            <Label htmlFor="notes">Order Notes</Label>
            <Input
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Additional notes about the order"
            />
          </div>
          <div className="border-t pt-4 space-y-2">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>${(calculateSubtotal() / 100).toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Extra delivery:</span>
              <span>${formData.deliveryFee.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-lg">
              <span>Total:</span>
              <span>${(calculateTotal() / 100).toFixed(2)}</span>
            </div>
          </div>
          <Button
            onClick={handleSave}
            disabled={saving || items.length === 0 || needsTenantSelection}
            className="w-full bg-[#D97706] hover:bg-[#B45309]"
          >
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Creating...' : 'Create Order'}
          </Button>
        </CardContent>
      </Card>

      {/* Error Dialog */}
      <Dialog open={!!error} onOpenChange={() => setError(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Error</DialogTitle>
            <DialogDescription>{error}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setError(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

