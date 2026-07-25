'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UploadButton } from '@/components/admin/UploadButtonStub'
import { ArrowLeft, Save, Eye, X, Plus as PlusIcon, Trash2, Warehouse } from 'lucide-react'
import Image from 'next/image'
import { getTenantSelection } from '@/lib/tenant-client'
import type { OurFileRouter } from '@/app/api/uploadthing/core'
import { VariantManager } from './VariantManager'
import { ProductInventoryDetail } from './ProductInventoryDetail'
import { ProductFicheEditor } from './ProductFicheEditor'
import { useCurrency } from '@/hooks/use-currency'
import { toast } from 'sonner'
import {
  type ProductFicheFormData,
  emptyFicheFormData,
  ficheFormFromProduct,
  cleanSpecsForSave,
} from '@/lib/store-frontend/product-specs-admin'

interface Media {
  id: string
  url: string
  filename: string | null
  alt: string | null
  position: number
}

interface Product {
  id: string
  title: string
  slug: string
  description: string
  priceInt: number
  minPriceInt: number | null
  compareAtPrice: number | null
  media?: Media[]
  stockQty: number
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
  subtitle?: string | null
  productKind?: string | null
  categoryId?: string | null
  category?: { id: string; name: string; slug: string } | null
  origin?: string | null
  material?: string | null
  saleLabel?: string | null
  specs?: unknown
  details?: unknown
  tenant?: { slug: string; name: string }
}

interface ProductVariant {
  id: string
  name: string
  sku: string | null
  priceInt: number
  stockQty: number
  position: number
}

export function ProductEditor({ productId }: { productId?: string }) {
  const router = useRouter()
  const { formatCurrency, symbol } = useCurrency()
  const [loading, setLoading] = useState(!!productId)
  const [saving, setSaving] = useState(false)
  const [product, setProduct] = useState<Product | null>(null)
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [inventoryDetailOpen, setInventoryDetailOpen] = useState(false)
  const [editorTab, setEditorTab] = useState<'general' | 'fiche'>('general')
  const [ficheData, setFicheData] = useState<ProductFicheFormData>(emptyFicheFormData())
  const [categories, setCategories] = useState<{ id: string; name: string; slug: string }[]>([])
  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    description: '',
    priceInt: 0,
    minPriceInt: null as number | null,
    compareAtPrice: null as number | null,
    stockQty: 0,
    status: 'DRAFT' as 'ACTIVE' | 'DRAFT' | 'ARCHIVED',
    categoryId: null as string | null,
    media: [] as Media[],
  })

  useEffect(() => {
    fetchCategories()
    if (productId) {
      fetchProduct()
      fetchVariants()
    }
  }, [productId])

  const fetchCategories = async () => {
    try {
      const sel = getTenantSelection()
      const tenantId = sel.mode === 'one' ? sel.tenantId : undefined
      const url = tenantId ? `/api/admin/categories?tenantId=${tenantId}` : '/api/admin/categories'
      const res = await fetch(url)
      if (res.ok) {
        const data = await res.json()
        setCategories(data.categories || [])
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error)
    }
  }

  const fetchProduct = async () => {
    try {
      const res = await fetch(`/api/admin/products/${productId}`)
      if (res.ok) {
        const data = await res.json()
        const p = data.product
        setProduct(p)
        
        // Fetch media for this product
        const mediaRes = await fetch(`/api/admin/media?productId=${productId}`)
        const mediaData = mediaRes.ok ? await mediaRes.json() : { media: [] }
        
        setFormData({
          title: p.title,
          slug: p.slug,
          description: p.description || '',
          priceInt: p.priceInt,
          minPriceInt: p.minPriceInt || null,
          compareAtPrice: p.compareAtPrice || null,
          stockQty: p.stockQty,
          status: p.status,
          categoryId: p.categoryId || p.category?.id || null,
          media: mediaData.media || [],
        })
        setFicheData(ficheFormFromProduct(p))
      }
    } catch (error) {
      console.error('Failed to fetch product:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchVariants = async () => {
    if (!productId) return
    try {
      const res = await fetch(`/api/admin/products/${productId}/variants`)
      if (res.ok) {
        const data = await res.json()
        setVariants(data.variants || [])
      }
    } catch (error) {
      console.error('Failed to fetch variants:', error)
    }
  }

  const handleSave = async (publish = false) => {
    setSaving(true)
    try {
      const sel = getTenantSelection()
      const tenantId = sel.mode === 'one' ? sel.tenantId : undefined

      const url = productId ? '/api/admin/products' : '/api/admin/products'
      const method = productId ? 'PATCH' : 'POST'
      // Exclude media from formData as it's managed separately
      const { media, ...productData } = formData
      const cleanedSpecs = cleanSpecsForSave(ficheData.specs)
      const fichePayload = {
        subtitle: ficheData.subtitle || undefined,
        productKind: ficheData.productKind || undefined,
        origin: ficheData.origin || undefined,
        material: ficheData.material || undefined,
        saleLabel: ficheData.saleLabel || null,
        specs: cleanedSpecs,
        details: ficheData.details.filter(Boolean),
      }
      const body = productId
        ? { id: productId, ...productData, ...fichePayload, categoryId: formData.categoryId, status: publish ? 'ACTIVE' : formData.status }
        : {
            ...productData,
            ...fichePayload,
            categoryId: formData.categoryId,
            status: publish ? 'ACTIVE' : formData.status,
            ...(tenantId && { tenantId }),
          }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        const data = await res.json()
        const savedProductId = data.product?.id || productId

        // If we have media that needs to be linked to the product (for new products)
        if (savedProductId && formData.media.length > 0) {
          // Update media records that don't have a productId yet
          const updatePromises = formData.media.map(async (mediaItem) => {
            if (!mediaItem.id) return
            
            try {
              // Check if this media record needs productId update
              const mediaCheckRes = await fetch(`/api/admin/media/${mediaItem.id}`)
              if (mediaCheckRes.ok) {
                const mediaData = await mediaCheckRes.json()
                if (!mediaData.media.productId) {
                  // Update media to link to product
                  const updateRes = await fetch(`/api/admin/media/${mediaItem.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ productId: savedProductId }),
                  })
                  if (!updateRes.ok) {
                    const errorData = await updateRes.json().catch(() => ({}))
                    console.error('Failed to update media record:', mediaItem.id, errorData)
                  }
                }
              }
            } catch (error) {
              console.error('Failed to update media record:', error)
            }
          })
          
          await Promise.all(updatePromises)
          
          // Refresh media list after linking
          if (!productId) {
            const mediaRes = await fetch(`/api/admin/media?productId=${savedProductId}`)
            if (mediaRes.ok) {
              const mediaData = await mediaRes.json()
              setFormData(prev => ({
                ...prev,
                media: mediaData.media || [],
              }))
            }
          }
        }

        router.push(`/admin/products`)
        router.refresh()
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to save product')
      }
    } catch (error) {
      console.error('Failed to save product:', error)
      alert('Failed to save product')
    } finally {
      setSaving(false)
    }
  }

  const removeImage = async (mediaId: string, index: number) => {
    try {
      const res = await fetch(`/api/admin/media/${mediaId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setFormData({
          ...formData,
          media: formData.media.filter((_, i) => i !== index),
        })
      } else {
        alert('Failed to delete image')
      }
    } catch (error) {
      console.error('Failed to delete image:', error)
      alert('Failed to delete image')
    }
  }

  const handleDeleteProduct = async () => {
    if (!productId) return
    if (
      !confirm(
        `Delete « ${formData.title || 'this product'} »? This removes variants, media, and stock history. Products used on orders cannot be deleted.`,
      )
    ) {
      return
    }
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: 'DELETE',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Failed to delete product')
        return
      }
      toast.success('Product deleted')
      router.push('/admin/products')
    } catch (error) {
      console.error('Failed to delete product:', error)
      toast.error('Failed to delete product')
    }
  }

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-muted-foreground">Loading product...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/admin/products')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {productId ? 'Edit Product' : 'New Product'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {productId ? 'Update product information' : 'Create a new product'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {productId && (
            <Button
              variant="outline"
              className="border-red-200 text-red-700 hover:bg-red-50"
              onClick={() => void handleDeleteProduct()}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
          )}
          <Button variant="outline" onClick={() => handleSave(false)} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            Save Draft
          </Button>
          <Button onClick={() => handleSave(true)} disabled={saving}>
            {productId ? 'Save Changes' : 'Publish Product'}
          </Button>
        </div>
      </div>

      <Tabs value={editorTab} onValueChange={(v) => setEditorTab(v as 'general' | 'fiche')} className="w-full">
        <TabsList>
          <TabsTrigger value="general">Général</TabsTrigger>
          <TabsTrigger value="fiche">Fiche produit & SEO</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content - Left Side */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Product name and description</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="title">Product Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData({
                      ...formData,
                      title: e.target.value,
                      slug: formData.slug || generateSlug(e.target.value),
                    })
                  }}
                  placeholder="e.g., Cotton Tote - Ruby"
                  required
                />
              </div>
              <div>
                <Label htmlFor="slug">URL Slug</Label>
                <Input
                  id="slug"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder="e.g., cotton-tote-ruby"
                  required
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Used in the product URL
                </p>
              </div>
              <div>
                <Label htmlFor="categoryId">Category</Label>
                <Select
                  value={formData.categoryId || 'none'}
                  onValueChange={(v) =>
                    setFormData({ ...formData, categoryId: v === 'none' ? null : v })
                  }
                >
                  <SelectTrigger id="categoryId">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No category</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  <Link href="/admin/categories" className="underline hover:text-foreground">
                    Manage categories
                  </Link>
                </p>
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Product description..."
                  className="w-full min-h-[120px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
              </div>
            </CardContent>
          </Card>

          {/* Images */}
          <Card>
            <CardHeader>
              <CardTitle>Images</CardTitle>
              <CardDescription>Upload product images (unlimited)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {formData.media.map((media, index) => (
                  <div key={media.id} className="relative group">
                    <div className="aspect-[3/4] rounded-md border bg-muted overflow-hidden">
                      <Image
                        src={media.url}
                        alt={media.alt || `Product image ${index + 1}`}
                        width={200}
                        height={267}
                        className="h-full w-full object-cover"
                        unoptimized={media.url.includes('supabase.co')}
                      />
                    </div>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => removeImage(media.id, index)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
                <div className="aspect-[3/4] rounded-md border-2 border-dashed flex items-center justify-center p-4">
                  <div className="text-center">
                      <UploadButton
                        endpoint="productImage"
                        maxFiles={50}
                        onClientUploadComplete={async (res) => {
                          if (res && res.length > 0) {
                            const sel = getTenantSelection()
                            const newMedia: Media[] = []
                            
                            // Create media records for each uploaded file
                            for (let i = 0; i < res.length; i++) {
                              const file = res[i]
                              try {
                                const mediaRes = await fetch('/api/admin/media', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    url: file.url,
                                    filename: file.name,
                                    mimeType: file.type,
                                    fileSize: file.size,
                                    type: 'IMAGE',
                                    position: formData.media.length + i,
                                    productId: productId || undefined,
                                    ...(sel.mode === 'one' ? { tenantId: sel.tenantId } : {}),
                                  }),
                                })
                                
                                if (mediaRes.ok) {
                                  const mediaData = await mediaRes.json()
                                  newMedia.push(mediaData.media)
                                } else {
                                  const errorData = await mediaRes.json().catch(() => ({}))
                                  console.error('Failed to create media record:', errorData)
                                  // Still add to UI even if API call fails, using the URL directly
                                  newMedia.push({
                                    id: `temp-${Date.now()}-${i}`,
                                    url: file.url,
                                    filename: file.name || null,
                                    alt: null,
                                    position: formData.media.length + i,
                                  })
                                }
                              } catch (error) {
                                console.error('Failed to create media record:', error)
                                // Still add to UI even if API call fails
                                newMedia.push({
                                  id: `temp-${Date.now()}-${i}`,
                                  url: file.url,
                                  filename: file.name || null,
                                  alt: null,
                                  position: formData.media.length + i,
                                })
                              }
                            }
                            
                            setFormData({
                              ...formData,
                              media: [...formData.media, ...newMedia],
                            })
                          }
                        }}
                      onUploadError={(error) => {
                        console.error('Upload error:', error)
                        alert(`Upload failed: ${error.message || 'Please check your UploadThing configuration in .env file'}`)
                      }}
                      className="ut-button:bg-primary ut-button:hover:bg-primary/90 ut-button:ut-readying:bg-primary/50"
                        content={{
                          button: formData.media.length === 0 
                            ? "Upload Images" 
                            : `Upload More Images (${formData.media.length} already uploaded)`,
                          allowedContent: "Select multiple images (WebP, PNG, JPG up to 4MB each, up to 50 at once)",
                        }}
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Max 4MB per image • Select multiple files at once (Ctrl/Cmd+Click or Shift+Click) • Unlimited total images
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pricing & Inventory & Variants */}
          <Tabs defaultValue="pricing" className="w-full">
            <TabsList>
              <TabsTrigger value="pricing">Pricing</TabsTrigger>
              <TabsTrigger value="inventory">Inventory</TabsTrigger>
              <TabsTrigger value="variants">Variants</TabsTrigger>
            </TabsList>
            <TabsContent value="pricing" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Pricing</CardTitle>
                  <CardDescription>Set the product price</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="priceInt">Price ({symbol})</Label>
                    <Input
                      id="priceInt"
                      type="number"
                      step="0.01"
                      value={(formData.priceInt / 100).toFixed(2)}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value) || 0
                        setFormData({ ...formData, priceInt: Math.round(value * 100) })
                      }}
                      placeholder="29.99"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="compareAtPrice">Compare At Price (Original Price) - Optional</Label>
                    <Input
                      id="compareAtPrice"
                      type="number"
                      step="0.01"
                      value={formData.compareAtPrice ? (formData.compareAtPrice / 100).toFixed(2) : ''}
                      onChange={(e) => {
                        const value = e.target.value === '' ? null : parseFloat(e.target.value) || 0
                        setFormData({ 
                          ...formData, 
                          compareAtPrice: value === null ? null : Math.round(value * 100) 
                        })
                      }}
                      placeholder="39.99"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Used to show "was $X, now $Y" pricing. Leave empty if not applicable.
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="minPriceInt">Minimum Price ({symbol}) - Optional</Label>
                    <Input
                      id="minPriceInt"
                      type="number"
                      step="0.01"
                      value={formData.minPriceInt ? (formData.minPriceInt / 100).toFixed(2) : ''}
                      onChange={(e) => {
                        const value = e.target.value === '' ? null : parseFloat(e.target.value) || 0
                        setFormData({ 
                          ...formData, 
                          minPriceInt: value === null ? null : Math.round(value * 100) 
                        })
                      }}
                      placeholder="24.99"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Minimum price agents can sell this product for. Agents will see a warning if they try to sell below this price.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="inventory" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Inventory</CardTitle>
                      <CardDescription>
                        {variants.length > 0 
                          ? `Total stock: ${variants.reduce((sum, v) => sum + v.stockQty, 0)} (from ${variants.length} variants)`
                          : `Current stock: ${formData.stockQty} units`}
                      </CardDescription>
                    </div>
                    {productId && (
                      <Button
                        variant="outline"
                        onClick={() => setInventoryDetailOpen(true)}
                        className="flex items-center gap-2"
                      >
                        <Warehouse className="h-4 w-4" />
                        Manage Stock
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div>
                    <Label htmlFor="stockQty">Stock Quantity</Label>
                    <Input
                      id="stockQty"
                      type="number"
                      value={formData.stockQty}
                      onChange={(e) => setFormData({ ...formData, stockQty: parseInt(e.target.value) || 0 })}
                      placeholder="0"
                      required
                      disabled={variants.length > 0}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {variants.length > 0 
                        ? 'Stock is managed per variant. Use "Manage Stock" button above for location-based inventory or the Variants tab to set stock for each variant.'
                        : 'Enter the total number of items in stock. Use "Manage Stock" button above for location-based inventory management.'}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="variants" className="space-y-4">
              {!productId ? (
                <Card>
                  <CardContent className="pt-6">
                    <p className="text-sm text-muted-foreground text-center">
                      Save the product first to add variants and options.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <VariantManager 
                  productId={productId} 
                  basePrice={formData.priceInt}
                  productImages={formData.media.map(m => m.url)}
                  productMedia={formData.media}
                />
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Sidebar - Right Side */}
        <div className="space-y-6">
          {/* Status */}
          <Card>
            <CardHeader>
              <CardTitle>Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="status">Product Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value: 'ACTIVE' | 'DRAFT' | 'ARCHIVED') =>
                    setFormData({ ...formData, status: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="DRAFT">Draft</SelectItem>
                    <SelectItem value="ARCHIVED">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Preview */}
          <Card>
            <CardHeader>
              <CardTitle>Preview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {product?.tenant?.slug && formData.slug ? (
                <Button variant="outline" size="sm" className="w-full" asChild>
                  <a
                    href={`/${product.tenant.slug}/fr/products/${formData.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    Voir sur la boutique
                  </a>
                </Button>
              ) : null}
              <div className="space-y-4">
                <div className="aspect-[3/4] rounded-md border bg-muted overflow-hidden">
                  {formData.media[0] ? (
                    <Image
                      src={formData.media[0].url}
                      alt={formData.media[0].alt || formData.title || 'Product preview'}
                      width={300}
                      height={400}
                      className="h-full w-full object-cover"
                      unoptimized={formData.media[0].url.includes('supabase.co')}
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                      No image
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold">{formData.title || 'Product Title'}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    {formData.compareAtPrice && formData.compareAtPrice > formData.priceInt ? (
                      <>
                        <p className="text-sm text-muted-foreground line-through">
                          {formatCurrency(formData.compareAtPrice)}
                        </p>
                        <p className="text-sm font-semibold text-red-600">
                          {formatCurrency(formData.priceInt)}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {formatCurrency(formData.priceInt)}
                      </p>
                    )}
                  </div>
                  {formData.minPriceInt && (
                    <p className="text-xs text-orange-600 mt-1">
                      Min: {formatCurrency(formData.minPriceInt)}
                    </p>
                  )}
                  {formData.stockQty > 0 ? (
                    <p className="text-sm text-green-600 mt-1">{formData.stockQty} in stock</p>
                  ) : (
                    <p className="text-sm text-red-600 mt-1">Out of stock</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
        </TabsContent>

        <TabsContent value="fiche" className="mt-6">
          <ProductFicheEditor
            value={ficheData}
            onChange={setFicheData}
            productTitle={formData.title}
          />
        </TabsContent>
      </Tabs>

      {/* Product Inventory Detail Sheet — outside tabs */}
      {productId && (
        <ProductInventoryDetail
          productId={productId}
          open={inventoryDetailOpen}
          onOpenChange={setInventoryDetailOpen}
          onStockUpdated={() => {
            fetchProduct()
            fetchVariants()
          }}
        />
      )}
    </div>
  )
}

