'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { getTenantSelection } from '@/lib/tenant-client'
import { ArrowUpDown, Search, Filter, FileText, MessageCircle, Plus, Warehouse, Grid3x3, List, Trash2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { ProductInventoryDetail } from './ProductInventoryDetail'
import { useCurrency } from '@/hooks/use-currency'
import { toast } from 'sonner'

interface Product {
  id: string
  title: string
  slug: string
  description: string
  priceInt: number
  images: string[]
  stockQty: number
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
  createdAt: string
  updatedAt: string
  variants?: Array<{
    id: string
    name: string
    stockQty: number
  }>
}

export function ProductsTable() {
  const router = useRouter()
  const { formatCurrency } = useCurrency()
  const [products, setProducts] = useState<Product[]>([])
  const [allProducts, setAllProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('all')
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set())
  const [selectAll, setSelectAll] = useState(false)
  const [inventoryDetailOpen, setInventoryDetailOpen] = useState(false)
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list')

  useEffect(() => {
    fetchProducts()
    const onTenant = () => fetchProducts()
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [activeTab])

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      
      const res = await fetch(`/api/admin/products?${params}`)
      const data = await res.json()
      const fetched = data.products || []
      
      setAllProducts(fetched)
      
      // Client-side filtering by status
      let filtered = fetched
      if (activeTab === 'active') {
        filtered = fetched.filter((p: Product) => p.status === 'ACTIVE')
      } else if (activeTab === 'draft') {
        filtered = fetched.filter((p: Product) => p.status === 'DRAFT')
      } else if (activeTab === 'archived') {
        filtered = fetched.filter((p: Product) => p.status === 'ARCHIVED')
      }
      
      setProducts(filtered)
    } catch (error) {
      console.error('Failed to fetch products:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${date.getDate()} ${months[date.getMonth()]}, ${date.getFullYear()}`
  }


  const getStatusBadge = (status: string): { label: string; color: string; dotColor: string } => {
    const statusMap: Record<string, { label: string; color: string; dotColor: string }> = {
      ACTIVE: { label: 'Active', color: 'bg-emerald-50 text-emerald-700 rounded-xl', dotColor: 'bg-emerald-500' },
      DRAFT: { label: 'Draft', color: 'bg-neutral-100 text-neutral-700 rounded-xl', dotColor: 'bg-neutral-500' },
      ARCHIVED: { label: 'Archived', color: 'bg-amber-50 text-amber-700 rounded-xl', dotColor: 'bg-amber-500' },
    }
    return statusMap[status] || statusMap.DRAFT
  }

  const getStockDisplay = (product: Product) => {
    if (product.variants && product.variants.length > 0) {
      const totalStock = product.variants.reduce((sum, v) => sum + v.stockQty, 0)
      if (totalStock === 0) {
        return <span className="text-red-600">0 in stock</span>
      }
      return <span className="text-green-600">{totalStock} in stock</span>
    }
    if (product.stockQty === 0) {
      return <span className="text-red-600">0 in stock</span>
    }
    return <span className="text-green-600">{product.stockQty} in stock</span>
  }

  const getFirstImage = (images: string[]): string | null => {
    if (!images || !Array.isArray(images) || images.length === 0) return null
    return images[0]
  }

  const handleDeleteProduct = async (product: Product) => {
    if (
      !confirm(
        `Delete « ${product.title} »? This removes variants, media, and stock history. Products used on orders cannot be deleted.`,
      )
    ) {
      return
    }
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Failed to delete product')
        return
      }
      toast.success('Product deleted')
      setSelectedProducts((prev) => {
        const next = new Set(prev)
        next.delete(product.id)
        return next
      })
      await fetchProducts()
    } catch (error) {
      console.error('Failed to delete product:', error)
      toast.error('Failed to delete product')
    }
  }

  const toggleProductSelection = (productId: string) => {
    setSelectedProducts(prev => {
      const newSet = new Set(prev)
      if (newSet.has(productId)) {
        newSet.delete(productId)
      } else {
        newSet.add(productId)
      }
      setSelectAll(newSet.size === products.length && products.length > 0)
      return newSet
    })
  }

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelectedProducts(new Set())
    } else {
      setSelectedProducts(new Set(products.map(p => p.id)))
    }
    setSelectAll(!selectAll)
  }

  const statusCounts = {
    all: allProducts.length,
    active: allProducts.filter(p => p.status === 'ACTIVE').length,
    draft: allProducts.filter(p => p.status === 'DRAFT').length,
    archived: allProducts.filter(p => p.status === 'ARCHIVED').length,
  }

  if (loading) {
    return <div className="text-center py-8 text-neutral-500 font-medium">Loading products...</div>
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
              All ({statusCounts.all})
            </TabsTrigger>
            <TabsTrigger 
              value="active"
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              Active ({statusCounts.active})
            </TabsTrigger>
            <TabsTrigger 
              value="draft"
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              Draft ({statusCounts.draft})
            </TabsTrigger>
            <TabsTrigger 
              value="archived"
              className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl"
            >
              Archived ({statusCounts.archived})
            </TabsTrigger>
            <Button 
              variant="ghost" 
              size="sm"
              className="ml-2 rounded-xl text-slate-700 hover:bg-neutral-100 font-semibold"
              onClick={() => router.push('/admin/products/new')}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </TabsList>

          {/* Table Actions */}
          <div className="flex items-center gap-2">
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="sm"
              className="rounded-xl data-[state=default]:bg-black data-[state=default]:text-white data-[state=outline]:border-neutral-200 data-[state=outline]:bg-neutral-50"
              onClick={() => setViewMode('grid')}
            >
              <Grid3x3 className="h-4 w-4 mr-2" />
              Grid
            </Button>
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              size="sm"
              className="rounded-xl data-[state=default]:bg-black data-[state=default]:text-white data-[state=outline]:border-neutral-200 data-[state=outline]:bg-neutral-50"
              onClick={() => setViewMode('list')}
            >
              <List className="h-4 w-4 mr-2" />
              List
            </Button>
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
          {products.length === 0 ? (
            <div className="border border-neutral-100 rounded-2xl bg-neutral-50/50 p-8 text-center text-neutral-500 font-medium">
              No products found
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {products.map((product) => {
                const statusBadge = getStatusBadge(product.status)
                const imageUrl = getFirstImage(product.images)
                return (
                  <Card key={product.id} className="overflow-hidden rounded-2xl border border-neutral-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="relative aspect-[3/4] bg-neutral-100">
                      {imageUrl ? (
                        <Image
                          src={imageUrl}
                          alt={product.title}
                          fill
                          className="object-cover"
                          unoptimized={imageUrl.includes('supabase.co')}
                        />
                      ) : (
                        <div className="h-full flex items-center justify-center text-neutral-400 font-medium">
                          No image
                        </div>
                      )}
                    </div>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <Checkbox 
                          checked={selectedProducts.has(product.id)}
                          onCheckedChange={() => toggleProductSelection(product.id)}
                          className="border-neutral-300"
                        />
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold ${statusBadge.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotColor}`}></span>
                          {statusBadge.label}
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-800 mb-1 line-clamp-2">{product.title}</h3>
                      <p className="text-sm text-neutral-500 mb-3">{product.slug}</p>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-sm text-neutral-500">{formatDate(product.createdAt)}</span>
                        <span className="text-sm font-bold text-slate-800">{formatCurrency(product.priceInt)}</span>
                      </div>
                      <div className="mb-3">{getStockDisplay(product)}</div>
                      <div className="flex items-center gap-2">
                        <Link href={`/admin/products/${product.id}/edit`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700">
                            <FileText className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                        </Link>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700"
                          onClick={() => {
                            setSelectedProductId(product.id)
                            setInventoryDetailOpen(true)
                          }}
                        >
                          <Warehouse className="h-4 w-4 mr-1" />
                          Stock
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-xl border-red-100 bg-red-50 font-semibold text-red-700 hover:bg-red-100"
                          onClick={() => void handleDeleteProduct(product)}
                          title="Delete product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          ) : (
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
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Product</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">
                        <div className="flex items-center gap-1">
                          Date
                          <ArrowUpDown className="h-4 w-4 text-neutral-400" />
                        </div>
                      </TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Status</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Stock</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Price</TableHead>
                      <TableHead className="text-base font-bold text-neutral-400 py-4">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {products.map((product) => {
                      const statusBadge = getStatusBadge(product.status)
                      const imageUrl = getFirstImage(product.images)
                      return (
                        <TableRow key={product.id} className="hover:bg-neutral-50/50 border-b border-neutral-50">
                          <TableCell className="py-4">
                            <Checkbox 
                              checked={selectedProducts.has(product.id)}
                              onCheckedChange={() => toggleProductSelection(product.id)}
                              className="border-neutral-300"
                            />
                          </TableCell>
                          <TableCell className="py-4">
                            <div className="flex items-center gap-3">
                              <div className="h-20 w-14 flex-shrink-0 rounded-xl border border-neutral-200 bg-neutral-50 overflow-hidden">
                                {imageUrl ? (
                                  <Image
                                    src={imageUrl}
                                    alt={product.title}
                                    width={56}
                                    height={80}
                                    className="h-full w-full object-cover"
                                    unoptimized={imageUrl.includes('supabase.co')}
                                  />
                                ) : (
                                  <div className="h-full w-full flex items-center justify-center text-neutral-400 text-xs font-medium">
                                    No image
                                  </div>
                                )}
                              </div>
                              <div>
                                <div className="font-bold text-slate-800">{product.title}</div>
                                <div className="text-sm text-neutral-500">{product.slug}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-slate-700 py-4">{formatDate(product.createdAt)}</TableCell>
                          <TableCell className="py-4">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${statusBadge.color}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotColor}`}></span>
                              {statusBadge.label}
                            </span>
                          </TableCell>
                          <TableCell className="py-4">{getStockDisplay(product)}</TableCell>
                          <TableCell className="font-bold text-slate-800 py-4">{formatCurrency(product.priceInt)}</TableCell>
                          <TableCell className="py-4">
                            <div className="flex items-center gap-2">
                              <Link href={`/admin/products/${product.id}/edit`}>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title="Edit product">
                                  <FileText className="h-4 w-4 text-slate-600" />
                                </Button>
                              </Link>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                title="Manage stock"
                                onClick={() => {
                                  setSelectedProductId(product.id)
                                  setInventoryDetailOpen(true)
                                }}
                              >
                                <Warehouse className="h-4 w-4 text-slate-700" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                title="Delete product"
                                onClick={() => void handleDeleteProduct(product)}
                              >
                                <Trash2 className="h-4 w-4 text-red-600" />
                              </Button>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title="View comments">
                                <MessageCircle className="h-4 w-4 text-slate-600" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Product Inventory Detail Sheet */}
      <ProductInventoryDetail
        productId={selectedProductId}
        open={inventoryDetailOpen}
        onOpenChange={(open) => {
          setInventoryDetailOpen(open)
          if (!open) {
            setSelectedProductId(null)
          }
        }}
        onStockUpdated={() => {
          fetchProducts()
        }}
      />
    </div>
  )
}
