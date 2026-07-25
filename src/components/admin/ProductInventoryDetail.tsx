'use client'

import { useEffect, useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCurrency } from '@/hooks/use-currency'
import {
  MapPin,
  Package,
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  Grid3x3,
  List,
  TrendingUp,
  TrendingDown,
  History,
  Clock,
} from 'lucide-react'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { getTenantSelection } from '@/lib/tenant-client'

interface WarehouseStock {
  warehouseId: string
  quantity: number
}

interface Warehouse {
  id: string
  name: string
  country: string
  city: string
  address: string | null
}

interface Media {
  id: string
  url: string
  alt: string | null
  position: number
}

interface Variant {
  id: string
  name: string
  stockQty: number
  sku: string | null
  image?: string | null
  media?: Media[]
  locationStock: WarehouseStock[]
}

interface ProductInventory {
  id: string
  title: string
  slug: string
  media?: Media[]
  stockQty: number
  priceInt: number
  locationStock: WarehouseStock[]
  variants?: Variant[]
}

interface ProductInventoryDetailProps {
  productId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onStockUpdated?: () => void
}

export function ProductInventoryDetail({
  productId,
  open,
  onOpenChange,
  onStockUpdated,
}: ProductInventoryDetailProps) {
  const { formatCurrency } = useCurrency()
  const [product, setProduct] = useState<ProductInventory | null>(null)
  const [loading, setLoading] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [expandedVariants, setExpandedVariants] = useState<Set<string>>(new Set())
  const [stockDialogOpen, setStockDialogOpen] = useState(false)
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null)
  const [stockQuantity, setStockQuantity] = useState('')
  const [stockAction, setStockAction] = useState<'add' | 'remove'>('add')
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('')
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [loadingWarehouses, setLoadingWarehouses] = useState(false)
  const [variantDetailOpen, setVariantDetailOpen] = useState(false)
  const [selectedVariantForDetail, setSelectedVariantForDetail] = useState<Variant | null>(null)
  const [inventoryHistory, setInventoryHistory] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  useEffect(() => {
    if (open && productId) {
      fetchProductInventory()
      fetchWarehouses()
    } else {
      setProduct(null)
      setExpandedVariants(new Set())
    }
  }, [open, productId])

  const fetchWarehouses = async () => {
    setLoadingWarehouses(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      
      const res = await fetch(`/api/admin/warehouses?${params}`)
      if (res.ok) {
        const data = await res.json()
        setWarehouses(data.warehouses || [])
      }
    } catch (error) {
      console.error('Failed to fetch warehouses:', error)
    } finally {
      setLoadingWarehouses(false)
    }
  }

  const fetchVariantHistory = async (variantId: string) => {
    setLoadingHistory(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      
      const res = await fetch(`/api/admin/stock/variant/${variantId}/history?${params}`)
      if (res.ok) {
        const data = await res.json()
        setInventoryHistory(data.history || [])
      }
    } catch (error) {
      console.error('Failed to fetch variant history:', error)
    } finally {
      setLoadingHistory(false)
    }
  }

  const fetchProductInventory = async () => {
    if (!productId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/stock/${productId}`)
      const data = await res.json()
      // Convert media to images format and handle variant media
      const productData = {
        ...data.product,
        images: data.product.media ? data.product.media.map((m: Media) => m.url) : [],
        variants: data.product.variants?.map((v: any) => ({
          ...v,
          image: v.media && v.media.length > 0 ? v.media[0].url : null,
        })) || [],
      }
      setProduct(productData)
      // Also update warehouses from the response
      if (data.warehouses) {
        setWarehouses(data.warehouses)
      }
    } catch (error) {
      console.error('Failed to fetch product inventory:', error)
    } finally {
      setLoading(false)
    }
  }

  const getFirstImage = (media?: Media[]): string | null => {
    if (!media || !Array.isArray(media) || media.length === 0) return null
    return media[0].url
  }

  const getWarehouseLabel = (warehouseStock: WarehouseStock) => {
    const warehouse = warehouses.find(w => w.id === warehouseStock.warehouseId)
    if (warehouse) {
      return `${warehouse.name} (${warehouse.city}, ${warehouse.country})`
    }
    return `Warehouse ${warehouseStock.warehouseId}`
  }

  const getWarehouseById = (warehouseId: string) => {
    return warehouses.find(w => w.id === warehouseId)
  }

  const toggleVariantExpanded = (variantId: string) => {
    setExpandedVariants(prev => {
      const newSet = new Set(prev)
      if (newSet.has(variantId)) {
        newSet.delete(variantId)
      } else {
        newSet.add(variantId)
      }
      return newSet
    })
  }

  const openStockDialog = (variant: Variant, action: 'add' | 'remove', warehouseId?: string) => {
    setSelectedVariant(variant)
    setStockAction(action)
    setStockDialogOpen(true)
    setStockQuantity('')
    setSelectedWarehouseId(warehouseId || '')
  }

  const handleVariantStockUpdate = async () => {
    if (!selectedVariant || !stockQuantity) return

    const quantity = parseInt(stockQuantity)
    if (isNaN(quantity) || quantity <= 0) return

    const adjustment = stockAction === 'add' ? quantity : -quantity

    try {
      const res = await fetch('/api/admin/stock/variant', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: selectedVariant.id,
          quantity: adjustment,
          warehouseId: selectedWarehouseId && selectedWarehouseId !== '__none__' ? selectedWarehouseId : undefined,
        }),
      })

      if (res.ok) {
        await fetchProductInventory()
        setStockDialogOpen(false)
        setStockQuantity('')
        setSelectedWarehouseId('')
        setSelectedVariant(null)
        onStockUpdated?.()
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to update variant stock')
      }
    } catch (error) {
      console.error('Failed to update variant stock:', error)
      alert('Failed to update variant stock')
    }
  }

  const imageUrl = product ? getFirstImage(product.media) : null
  const hasVariants = product?.variants && product.variants.length > 0

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-[70vw] max-w-none p-0 overflow-hidden flex flex-col">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-center">
                <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite] text-[#D97706]"></div>
                <p className="mt-4 text-sm text-gray-500">Loading inventory...</p>
              </div>
            </div>
          ) : product ? (
            <div className="flex flex-col h-full max-h-screen">
              {/* Header */}
              <div className="px-6 py-5 border-b bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white">
                <div className="flex items-start gap-4">
                  <div className="h-16 w-16 flex-shrink-0 rounded-lg border-2 border-white/20 bg-white/10 backdrop-blur-sm overflow-hidden">
                    {imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={product.title}
                        width={64}
                        height={64}
                        className="h-full w-full object-cover"
                        unoptimized={imageUrl?.includes('supabase.co')}
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-white/60 text-xs">
                        <Package className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 pr-8">
                    <SheetTitle className="text-xl font-bold text-white mb-1 line-clamp-1">
                      {product.title}
                    </SheetTitle>
                    <SheetDescription className="text-white/80 text-sm">
                      {product.slug}
                    </SheetDescription>
                    <div className="flex items-center gap-6 mt-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full bg-white/60"></div>
                        <span className="text-sm text-white/90">
                          Total: <span className="font-semibold">{product.stockQty}</span> units
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full bg-white/60"></div>
                        <span className="text-sm text-white/90">
                          Price: <span className="font-semibold">{formatCurrency(product.priceInt)}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto px-6 py-6">
                {hasVariants ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                        <Package className="h-5 w-5 text-[#D97706]" />
                        Variants
                        <span className="text-sm font-normal text-gray-500">
                          ({product.variants!.length})
                        </span>
                      </h3>
                    </div>

                    <div className="space-y-3">
                      {product.variants!.map((variant) => {
                        const isExpanded = expandedVariants.has(variant.id)
                        const variantWarehouseStock = variant.locationStock || []
                        const totalVariantWarehouseStock = variantWarehouseStock.reduce(
                          (sum, loc) => sum + loc.quantity,
                          0
                        )
                        const hasWarehouses = variantWarehouseStock.length > 0

                        return (
                          <div
                            key={variant.id}
                            className="border border-neutral-200 rounded-xl bg-white hover:border-[#D97706]/30 hover:shadow-md transition-all duration-200 cursor-pointer"
                            onClick={() => {
                              setSelectedVariantForDetail(variant)
                              setVariantDetailOpen(true)
                              fetchVariantHistory(variant.id)
                            }}
                          >
                            {/* Variant Header - Always Visible */}
                            <div className="p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                  {variant.image && (
                                    <div className="h-14 w-14 flex-shrink-0 rounded-lg border border-neutral-200 bg-neutral-50 overflow-hidden">
                                      <Image
                                        src={variant.image}
                                        alt={variant.name}
                                        width={56}
                                        height={56}
                                        className="h-full w-full object-cover"
                                        unoptimized={variant.image?.includes('supabase.co')}
                                      />
                                    </div>
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <div className="font-semibold text-gray-900 mb-1">
                                      {variant.name}
                                    </div>
                                    {variant.sku && (
                                      <div className="text-xs text-gray-500 font-mono">
                                        SKU: {variant.sku}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Stock Badge */}
                                <div className="flex items-center gap-4">
                                  <div className="text-right">
                                    <div className="text-xs text-gray-500 mb-0.5">Stock</div>
                                    <div
                                      className={cn(
                                        'text-xl font-bold',
                                        variant.stockQty > 0
                                          ? 'text-green-600'
                                          : 'text-red-500'
                                      )}
                                    >
                                      {variant.stockQty}
                                    </div>
                                    {hasWarehouses && (
                                      <div className="text-xs text-gray-400 mt-0.5">
                                        {variantWarehouseStock.length} warehouse{variantWarehouseStock.length > 1 ? 's' : ''}
                                      </div>
                                    )}
                                  </div>

                                  {/* Action Buttons */}
                                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                    <Button
                                      size="sm"
                                      className="h-9 px-3 bg-green-50 hover:bg-green-100 text-green-700 border border-green-200"
                                      onClick={() => openStockDialog(variant, 'add')}
                                    >
                                      <Plus className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      className="h-9 px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200"
                                      onClick={() => openStockDialog(variant, 'remove')}
                                    >
                                      <Minus className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-9 px-3"
                                      onClick={() => {
                                        setSelectedVariantForDetail(variant)
                                        setVariantDetailOpen(true)
                                        fetchVariantHistory(variant.id)
                                      }}
                                      title="View details and history"
                                    >
                                      <History className="h-4 w-4" />
                                    </Button>
                                    {hasWarehouses && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-9 px-3"
                                        onClick={() => toggleVariantExpanded(variant.id)}
                                      >
                                        {isExpanded ? (
                                          <ChevronUp className="h-4 w-4" />
                                        ) : (
                                          <ChevronDown className="h-4 w-4" />
                                        )}
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Expanded Warehouses View */}
                            {isExpanded && hasWarehouses && (
                              <div className="border-t border-neutral-100 bg-neutral-50/50 p-4">
                                <div className="flex items-center justify-between mb-4">
                                  <h4 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-[#D97706]" />
                                    Warehouses ({variantWarehouseStock.length})
                                  </h4>
                                  <div className="flex items-center gap-1 bg-white rounded-lg p-1 border border-neutral-200">
                                    <Button
                                      variant={viewMode === 'grid' ? 'default' : 'ghost'}
                                      size="sm"
                                      className="h-7 px-2 text-xs"
                                      onClick={() => setViewMode('grid')}
                                    >
                                      <Grid3x3 className="h-3.5 w-3.5 mr-1" />
                                      Grid
                                    </Button>
                                    <Button
                                      variant={viewMode === 'list' ? 'default' : 'ghost'}
                                      size="sm"
                                      className="h-7 px-2 text-xs"
                                      onClick={() => setViewMode('list')}
                                    >
                                      <List className="h-3.5 w-3.5 mr-1" />
                                      List
                                    </Button>
                                  </div>
                                </div>

                                {viewMode === 'grid' ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {variantWarehouseStock.map((warehouseStock, index) => {
                                      const warehouse = getWarehouseById(warehouseStock.warehouseId)
                                      return (
                                        <div
                                          key={index}
                                          className="bg-white rounded-lg border border-neutral-200 p-3 hover:border-[#D97706]/50 hover:shadow-sm transition-all"
                                        >
                                          <div className="flex items-start justify-between mb-2">
                                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                              <MapPin className="h-4 w-4 text-[#D97706] flex-shrink-0" />
                                              <span className="text-sm font-medium text-gray-900 truncate">
                                                {warehouse ? warehouse.name : `Warehouse ${warehouseStock.warehouseId}`}
                                              </span>
                                            </div>
                                          </div>
                                          {warehouse && (
                                            <div className="text-xs text-gray-500 mb-2">
                                              {warehouse.city}, {warehouse.country}
                                            </div>
                                          )}
                                          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                                            <span className="text-xs text-gray-500">Available</span>
                                            <span
                                              className={cn(
                                                'text-lg font-bold',
                                                warehouseStock.quantity > 0
                                                  ? 'text-green-600'
                                                  : 'text-red-500'
                                              )}
                                            >
                                              {warehouseStock.quantity}
                                            </span>
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                ) : (
                                  <div className="bg-white rounded-lg border border-neutral-200 overflow-hidden">
                                    <div className="divide-y divide-gray-100">
                                      {variantWarehouseStock.map((warehouseStock, index) => {
                                        const warehouse = getWarehouseById(warehouseStock.warehouseId)
                                        return (
                                          <div
                                            key={index}
                                            className="px-4 py-3 hover:bg-neutral-50 transition-colors"
                                          >
                                            <div className="flex items-center justify-between">
                                              <div className="flex items-center gap-3">
                                                <MapPin className="h-4 w-4 text-[#D97706]" />
                                                <div>
                                                  <div className="font-medium text-gray-900">
                                                    {warehouse ? warehouse.name : `Warehouse ${warehouseStock.warehouseId}`}
                                                  </div>
                                                  {warehouse && (
                                                    <div className="text-xs text-gray-500 mt-0.5">
                                                      {warehouse.city}, {warehouse.country}
                                                      {warehouse.address && ` • ${warehouse.address}`}
                                                    </div>
                                                  )}
                                                </div>
                                              </div>
                                              <div className="text-right">
                                                <span
                                                  className={cn(
                                                    'text-lg font-bold',
                                                    warehouseStock.quantity > 0
                                                      ? 'text-green-600'
                                                      : 'text-red-500'
                                                  )}
                                                >
                                                  {warehouseStock.quantity}
                                                </span>
                                                <div className="text-xs text-gray-400">units</div>
                                              </div>
                                            </div>
                                          </div>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-16">
                    <div className="h-20 w-20 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                      <Package className="h-10 w-10 text-gray-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No Variants</h3>
                    <p className="text-sm text-gray-500 text-center max-w-sm">
                      This product doesn't have variants. Stock is managed at the product level.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Quick Stock Update Dialog */}
      <Dialog open={stockDialogOpen} onOpenChange={setStockDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {stockAction === 'add' ? (
                <>
                  <TrendingUp className="h-5 w-5 text-green-600" />
                  Add Stock
                </>
              ) : (
                <>
                  <TrendingDown className="h-5 w-5 text-red-600" />
                  Remove Stock
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {selectedVariant && (
                <span className="font-medium text-gray-900">{selectedVariant.name}</span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            <div className="space-y-2">
              <Label htmlFor="quantity" className="text-sm font-medium">
                Quantity
              </Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                placeholder="Enter quantity"
                className="h-11 text-lg"
                autoFocus
              />
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium flex items-center gap-2">
                <MapPin className="h-4 w-4 text-gray-500" />
                Warehouse (Optional)
              </Label>
              {loadingWarehouses ? (
                <div className="text-sm text-gray-500">Loading warehouses...</div>
              ) : warehouses.length === 0 ? (
                <div className="text-sm text-gray-500">
                  No warehouses available. Create warehouses in settings to track stock by location.
                </div>
              ) : (
                <Select value={selectedWarehouseId} onValueChange={setSelectedWarehouseId}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Select warehouse (optional)" />
                  </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No warehouse (general stock)</SelectItem>
                      {warehouses.map((warehouse) => (
                        <SelectItem key={warehouse.id} value={warehouse.id}>
                          {warehouse.name} - {warehouse.city}, {warehouse.country}
                        </SelectItem>
                      ))}
                    </SelectContent>
                </Select>
              )}
              {selectedWarehouseId && (
                <div className="text-xs text-gray-500 mt-1">
                  Stock will be tracked for the selected warehouse
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setStockDialogOpen(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleVariantStockUpdate}
              disabled={!stockQuantity}
              className={cn(
                'flex-1',
                stockAction === 'add'
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-red-600 hover:bg-red-700'
              )}
            >
              {stockAction === 'add' ? 'Add Stock' : 'Remove Stock'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Variant Detail Dialog */}
      <Dialog open={variantDetailOpen} onOpenChange={setVariantDetailOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-[#D97706]" />
              {selectedVariantForDetail?.name || 'Variant Details'}
            </DialogTitle>
            <DialogDescription>
              {selectedVariantForDetail?.sku ? (
                <span className="font-mono text-xs">SKU: {selectedVariantForDetail.sku}</span>
              ) : (
                <span>View variant inventory information</span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-6 py-4">
            {/* Warehouse Selection */}
            <div className="space-y-3">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#D97706]" />
                Add Stock to Warehouse
              </Label>
              {loadingWarehouses ? (
                <div className="text-sm text-gray-500">Loading warehouses...</div>
              ) : warehouses.length === 0 ? (
                <div className="text-sm text-gray-500 p-3 bg-neutral-50 rounded-lg">
                  No warehouses available. Create warehouses in stock management to track stock by location.
                </div>
              ) : (
                <div className="space-y-2">
                <Select 
                  value={selectedWarehouseId || '__none__'} 
                  onValueChange={(value) => setSelectedWarehouseId(value === '__none__' ? '' : value)}
                >
                  <SelectTrigger>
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
                  {selectedWarehouseId && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1 bg-green-50 hover:bg-green-100 text-green-700 border border-green-200"
                        onClick={() => {
                          if (selectedVariantForDetail && selectedWarehouseId) {
                            openStockDialog(selectedVariantForDetail, 'add', selectedWarehouseId)
                            setVariantDetailOpen(false)
                          }
                        }}
                        disabled={!selectedWarehouseId}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Stock
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => setSelectedWarehouseId('')}
                      >
                        Clear
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Inventory History */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold flex items-center gap-2">
                  <History className="h-4 w-4 text-[#D97706]" />
                  Inventory History
                </Label>
                {loadingHistory && (
                  <div className="text-xs text-gray-500">Loading...</div>
                )}
              </div>
              {loadingHistory ? (
                <div className="text-center py-8 text-gray-500">Loading history...</div>
              ) : inventoryHistory.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-neutral-50 rounded-lg">
                  <Clock className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                  <p className="text-sm">No inventory history available</p>
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
                  <div className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
                    {inventoryHistory.map((entry, index) => {
                      const warehouse = warehouses.find(w => w.id === entry.warehouseId)
                      const isPositive = entry.quantity > 0
                      return (
                        <div key={entry.id || index} className="px-4 py-3 hover:bg-neutral-50 transition-colors">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={cn(
                                  "text-xs font-semibold px-2 py-0.5 rounded-full",
                                  entry.action === 'ADD' ? "bg-green-100 text-green-700" :
                                  entry.action === 'REMOVE' ? "bg-red-100 text-red-700" :
                                  "bg-blue-100 text-blue-700"
                                )}>
                                  {entry.action}
                                </span>
                                {warehouse && (
                                  <span className="text-xs text-gray-500 flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    {warehouse.name}
                                  </span>
                                )}
                              </div>
                              {entry.notes && (
                                <p className="text-xs text-gray-600 mt-1">{entry.notes}</p>
                              )}
                              <div className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {new Date(entry.createdAt).toLocaleString()}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className={cn(
                                "text-sm font-bold",
                                isPositive ? "text-green-600" : "text-red-600"
                              )}>
                                {isPositive ? '+' : ''}{entry.quantity}
                              </div>
                              <div className="text-xs text-gray-500 mt-1">
                                {entry.previousQty} → {entry.newQty}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setVariantDetailOpen(false)
              setSelectedVariantForDetail(null)
              setSelectedWarehouseId('')
              setInventoryHistory([])
            }}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
