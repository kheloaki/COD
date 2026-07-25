'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { getTenantSelection } from '@/lib/tenant-client'
import { Search, Grid3x3, List, Plus, Minus, MapPin, Eye, Warehouse, Edit, Trash2, X, Filter, ChevronDown, History as HistoryIcon } from 'lucide-react'
import Image from 'next/image'
import { CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { ProductInventoryDetail } from './ProductInventoryDetail'
import { StockHistoryPage } from './StockHistoryPage'
import { useCurrency } from '@/hooks/use-currency'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

type PageTab = 'stock' | 'add' | 'history'

function parseStockTab(raw: string | null, pathname: string | null): PageTab {
  if (raw === 'add' || raw === 'history' || raw === 'stock') return raw
  if (pathname?.includes('/stock/add')) return 'add'
  if (pathname?.includes('/stock/history')) return 'history'
  return 'stock'
}

interface Media {
  id: string
  url: string
  alt: string | null
  position: number
}

interface Product {
  id: string
  title: string
  slug: string
  images?: string[] // Backward compatibility - converted from media
  media?: Media[]
  stockQty: number
  priceInt: number
  status?: string
  material?: string | null
  origin?: string | null
  variants?: Array<{
    id: string
    name: string
    stockQty: number
    sku: string | null
  }>
}

export function StockPageContent() {
  const { formatCurrency, symbol } = useCurrency()
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const pageTab = parseStockTab(searchParams.get('tab'), pathname)
  const isAddPage = pageTab === 'add'
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [stockDialogOpen, setStockDialogOpen] = useState(false)
  const [stockQuantity, setStockQuantity] = useState('')
  const [stockAction, setStockAction] = useState<'add' | 'remove'>('add')
  const [selectedCountry, setSelectedCountry] = useState<string>('')
  const [selectedCity, setSelectedCity] = useState<string>('')
  const [customCity, setCustomCity] = useState('')
  const [inventoryDetailOpen, setInventoryDetailOpen] = useState(false)
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const [warehouses, setWarehouses] = useState<Array<{
    id: string
    name: string
    country: string
    city: string
    address: string | null
    isActive: boolean
  }>>([])
  const [warehouseDialogOpen, setWarehouseDialogOpen] = useState(false)
  const [warehouseFormData, setWarehouseFormData] = useState({
    name: '',
    country: '',
    city: '',
    address: '',
  })
  const [editingWarehouse, setEditingWarehouse] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'products' | 'warehouses'>('products')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState({
    status: '' as '' | 'ACTIVE' | 'DRAFT' | 'ARCHIVED',
    stockStatus: '' as '' | 'in_stock' | 'out_of_stock' | 'low_stock',
    priceMin: '',
    priceMax: '',
    material: '',
    origin: '',
    hasVariants: '' as '' | 'yes' | 'no',
    warehouseId: '',
    sortBy: 'createdAt' as 'createdAt' | 'title' | 'stockQty' | 'priceInt',
    sortOrder: 'desc' as 'asc' | 'desc',
  })

  // Quick add stock sheet (Add Stock page)
  const [quickSheetOpen, setQuickSheetOpen] = useState(false)
  const [quickProductId, setQuickProductId] = useState('')
  const [quickVariantId, setQuickVariantId] = useState('')
  const [quickWarehouseId, setQuickWarehouseId] = useState('')
  const [quickAction, setQuickAction] = useState<'add' | 'remove'>('add')
  const [quickQuantity, setQuickQuantity] = useState('')

  // African countries and cities
  const countries = [
    'Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cabo Verde', 'Cameroon', 
    'Central African Republic', 'Chad', 'Comoros', 'Congo', 'Côte d\'Ivoire', 'Djibouti', 'DR Congo', 
    'Egypt', 'Equatorial Guinea', 'Eritrea', 'Eswatini', 'Ethiopia', 'Gabon', 'Gambia', 'Ghana', 
    'Guinea', 'Guinea-Bissau', 'Kenya', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi', 
    'Mali', 'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Nigeria', 
    'Rwanda', 'São Tomé and Príncipe', 'Senegal', 'Seychelles', 'Sierra Leone', 'Somalia', 
    'South Africa', 'South Sudan', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'Zambia', 
    'Zimbabwe', 'Other'
  ]
  
  const citiesByCountry: Record<string, string[]> = {
    'Algeria': ['Algiers', 'Oran', 'Constantine', 'Annaba', 'Blida', 'Batna', 'Djelfa', 'Sétif', 'Sidi Bel Abbès', 'Biskra', 'Tébessa', 'Tlemcen', 'Béjaïa', 'Skikda', 'Other'],
    'Angola': ['Luanda', 'Huambo', 'Lobito', 'Benguela', 'Kuito', 'Lubango', 'Malanje', 'Namibe', 'Soyo', 'Cabinda', 'Other'],
    'Benin': ['Cotonou', 'Porto-Novo', 'Parakou', 'Djougou', 'Bohicon', 'Abomey', 'Natitingou', 'Lokossa', 'Ouidah', 'Other'],
    'Botswana': ['Gaborone', 'Francistown', 'Molepolole', 'Maun', 'Serowe', 'Selibe Phikwe', 'Kanye', 'Mahalapye', 'Mochudi', 'Other'],
    'Burkina Faso': ['Ouagadougou', 'Bobo-Dioulasso', 'Koudougou', 'Ouahigouya', 'Banfora', 'Dédougou', 'Kaya', 'Tenkodogo', 'Fada N\'gourma', 'Other'],
    'Burundi': ['Bujumbura', 'Gitega', 'Muyinga', 'Ruyigi', 'Ngozi', 'Rutana', 'Bururi', 'Makamba', 'Muramvya', 'Other'],
    'Cabo Verde': ['Praia', 'Mindelo', 'Santa Maria', 'Assomada', 'São Filipe', 'Tarrafal', 'Espargos', 'Porto Novo', 'Other'],
    'Cameroon': ['Douala', 'Yaoundé', 'Garoua', 'Bafoussam', 'Bamenda', 'Maroua', 'Buea', 'Kribi', 'Limbe', 'Kousseri', 'Other'],
    'Central African Republic': ['Bangui', 'Bimbo', 'Berbérati', 'Carnot', 'Bambari', 'Bouar', 'Bossangoa', 'Bria', 'Bangassou', 'Other'],
    'Chad': ['N\'Djamena', 'Moundou', 'Sarh', 'Abéché', 'Kelo', 'Koumra', 'Pala', 'Am Timan', 'Bongor', 'Other'],
    'Comoros': ['Moroni', 'Mutsamudu', 'Fomboni', 'Domoni', 'Tsimbeo', 'Ouani', 'Mirontsi', 'Other'],
    'Congo': ['Brazzaville', 'Pointe-Noire', 'Dolisie', 'Nkayi', 'Ouesso', 'Owando', 'Loandjili', 'Gamboma', 'Impfondo', 'Other'],
    'Côte d\'Ivoire': ['Abidjan', 'Bouaké', 'Daloa', 'Yamoussoukro', 'San-Pédro', 'Korhogo', 'Man', 'Divo', 'Gagnoa', 'Abengourou', 'Other'],
    'Djibouti': ['Djibouti', 'Ali Sabieh', 'Tadjourah', 'Obock', 'Dikhil', 'Arta', 'Holhol', 'Other'],
    'DR Congo': ['Kinshasa', 'Lubumbashi', 'Mbuji-Mayi', 'Kananga', 'Kisangani', 'Bukavu', 'Goma', 'Matadi', 'Kolwezi', 'Likasi', 'Other'],
    'Egypt': ['Cairo', 'Alexandria', 'Giza', 'Shubra El Kheima', 'Port Said', 'Suez', 'Luxor', 'Aswan', 'Mansoura', 'Tanta', 'Ismailia', 'Other'],
    'Equatorial Guinea': ['Malabo', 'Bata', 'Ebebiyín', 'Aconibe', 'Añisoc', 'Luba', 'Evinayong', 'Mongomo', 'Other'],
    'Eritrea': ['Asmara', 'Keren', 'Massawa', 'Assab', 'Mendefera', 'Adi Keyh', 'Dekemhare', 'Ak\'ordat', 'Other'],
    'Eswatini': ['Mbabane', 'Manzini', 'Big Bend', 'Malkerns', 'Nhlangano', 'Siteki', 'Piggs Peak', 'Lobamba', 'Other'],
    'Ethiopia': ['Addis Ababa', 'Dire Dawa', 'Mekele', 'Gondar', 'Awassa', 'Bahir Dar', 'Dessie', 'Jimma', 'Jijiga', 'Shashamane', 'Other'],
    'Gabon': ['Libreville', 'Port-Gentil', 'Franceville', 'Oyem', 'Moanda', 'Mouila', 'Tchibanga', 'Koulamoutou', 'Other'],
    'Gambia': ['Banjul', 'Serekunda', 'Brikama', 'Bakau', 'Farafenni', 'Lamin', 'Sukuta', 'Basse Santa Su', 'Other'],
    'Ghana': ['Accra', 'Kumasi', 'Tamale', 'Takoradi', 'Ashaiman', 'Sunyani', 'Cape Coast', 'Obuasi', 'Teshie', 'Tema', 'Other'],
    'Guinea': ['Conakry', 'Nzérékoré', 'Kankan', 'Kindia', 'Labé', 'Mamou', 'Boké', 'Kamsar', 'Faranah', 'Other'],
    'Guinea-Bissau': ['Bissau', 'Bafatá', 'Gabú', 'Bissorã', 'Bolama', 'Cacheu', 'Bubaque', 'Catió', 'Other'],
    'Kenya': ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Thika', 'Malindi', 'Kitale', 'Garissa', 'Kakamega', 'Other'],
    'Lesotho': ['Maseru', 'Teyateyaneng', 'Mafeteng', 'Hlotse', 'Mohale\'s Hoek', 'Maputsoe', 'Qacha\'s Nek', 'Quthing', 'Other'],
    'Liberia': ['Monrovia', 'Gbarnga', 'Buchanan', 'Ganta', 'Kakata', 'Zwedru', 'Harper', 'Voinjama', 'Other'],
    'Libya': ['Tripoli', 'Benghazi', 'Misrata', 'Tarhuna', 'Zliten', 'Ajdabiya', 'Sabha', 'Sirte', 'Tobruk', 'Other'],
    'Madagascar': ['Antananarivo', 'Toamasina', 'Antsirabe', 'Mahajanga', 'Fianarantsoa', 'Toliara', 'Antsiranana', 'Ambovombe', 'Other'],
    'Malawi': ['Lilongwe', 'Blantyre', 'Mzuzu', 'Zomba', 'Kasungu', 'Mangochi', 'Karonga', 'Salima', 'Other'],
    'Mali': ['Bamako', 'Sikasso', 'Mopti', 'Koutiala', 'Kayes', 'Ségou', 'Gao', 'Timbuktu', 'Kidal', 'Other'],
    'Mauritania': ['Nouakchott', 'Nouadhibou', 'Rosso', 'Kaédi', 'Zouérat', 'Kiffa', 'Atar', 'Aleg', 'Other'],
    'Mauritius': ['Port Louis', 'Beau Bassin-Rose Hill', 'Vacoas-Phoenix', 'Curepipe', 'Quatre Bornes', 'Triolet', 'Goodlands', 'Other'],
    'Morocco': ['Casablanca', 'Rabat', 'Fes', 'Marrakech', 'Tangier', 'Agadir', 'Meknes', 'Oujda', 'Kenitra', 'Tetouan', 'Safi', 'Other'],
    'Mozambique': ['Maputo', 'Matola', 'Beira', 'Nampula', 'Chimoio', 'Nacala', 'Quelimane', 'Tete', 'Lichinga', 'Other'],
    'Namibia': ['Windhoek', 'Rundu', 'Walvis Bay', 'Oshakati', 'Swakopmund', 'Katima Mulilo', 'Grootfontein', 'Rehoboth', 'Other'],
    'Niger': ['Niamey', 'Zinder', 'Maradi', 'Agadez', 'Tahoua', 'Dosso', 'Diffa', 'Tillabéri', 'Other'],
    'Nigeria': ['Lagos', 'Kano', 'Ibadan', 'Abuja', 'Port Harcourt', 'Benin City', 'Kaduna', 'Aba', 'Maiduguri', 'Ilorin', 'Other'],
    'Rwanda': ['Kigali', 'Butare', 'Gitarama', 'Ruhengeri', 'Gisenyi', 'Byumba', 'Cyangugu', 'Kibungo', 'Other'],
    'São Tomé and Príncipe': ['São Tomé', 'Trindade', 'Santana', 'Neves', 'Guadalupe', 'Santo Amaro', 'Other'],
    'Senegal': ['Dakar', 'Thiès', 'Rufisque', 'Kaolack', 'Ziguinchor', 'Saint-Louis', 'Touba', 'Mbour', 'Louga', 'Other'],
    'Seychelles': ['Victoria', 'Anse Boileau', 'Beau Vallon', 'Cascade', 'Takamaka', 'Other'],
    'Sierra Leone': ['Freetown', 'Bo', 'Kenema', 'Makeni', 'Koidu', 'Port Loko', 'Lunsar', 'Kabala', 'Other'],
    'Somalia': ['Mogadishu', 'Hargeisa', 'Kismayo', 'Berbera', 'Marka', 'Jamaame', 'Baidoa', 'Bosaso', 'Other'],
    'South Africa': ['Johannesburg', 'Cape Town', 'Durban', 'Pretoria', 'Port Elizabeth', 'Pietermaritzburg', 'Benoni', 'Tembisa', 'East London', 'Vereeniging', 'Other'],
    'South Sudan': ['Juba', 'Wau', 'Malakal', 'Yambio', 'Aweil', 'Rumbek', 'Torit', 'Bor', 'Other'],
    'Sudan': ['Khartoum', 'Omdurman', 'Port Sudan', 'Kassala', 'El Gedaref', 'Nyala', 'El Fasher', 'Kosti', 'Other'],
    'Tanzania': ['Dar es Salaam', 'Mwanza', 'Arusha', 'Dodoma', 'Mbeya', 'Morogoro', 'Tanga', 'Zanzibar City', 'Kigoma', 'Other'],
    'Togo': ['Lomé', 'Sokodé', 'Kara', 'Kpalimé', 'Atakpamé', 'Bassar', 'Tsévié', 'Aného', 'Other'],
    'Tunisia': ['Tunis', 'Sfax', 'Sousse', 'Kairouan', 'Bizerte', 'Gabès', 'Ariana', 'Gafsa', 'Monastir', 'Other'],
    'Uganda': ['Kampala', 'Gulu', 'Lira', 'Mbarara', 'Jinja', 'Mbale', 'Mukono', 'Masaka', 'Entebbe', 'Other'],
    'Zambia': ['Lusaka', 'Kitwe', 'Ndola', 'Kabwe', 'Chingola', 'Mufulira', 'Livingstone', 'Luanshya', 'Kasama', 'Other'],
    'Zimbabwe': ['Harare', 'Bulawayo', 'Chitungwiza', 'Mutare', 'Gweru', 'Epworth', 'Kwekwe', 'Kadoma', 'Masvingo', 'Other'],
    'Other': ['Other'],
  }

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      if (searchQuery) params.append('search', searchQuery)
      
      // Add filter parameters
      if (filters.status) params.append('status', filters.status)
      if (filters.stockStatus) params.append('stockStatus', filters.stockStatus)
      if (filters.priceMin) params.append('priceMin', filters.priceMin)
      if (filters.priceMax) params.append('priceMax', filters.priceMax)
      if (filters.material) params.append('material', filters.material)
      if (filters.origin) params.append('origin', filters.origin)
      if (filters.hasVariants) params.append('hasVariants', filters.hasVariants)
      if (filters.warehouseId) params.append('warehouseId', filters.warehouseId)
      if (filters.sortBy) params.append('sortBy', filters.sortBy)
      if (filters.sortOrder) params.append('sortOrder', filters.sortOrder)

      const res = await fetch(`/api/admin/stock?${params}`)
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}))
        console.error('Failed to fetch products:', res.status, errorData)
        setError(errorData.error || `Failed to load products (${res.status})`)
        setProducts([])
        return
      }
      const data = await res.json()
      setError(null)
      setProducts(data.products || [])
    } catch (error: any) {
      console.error('Failed to fetch products:', error)
      setError(error.message || 'Failed to fetch products')
      setProducts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
    fetchWarehouses()
    const onTenant = () => {
      fetchProducts()
      fetchWarehouses()
    }
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [])

  const fetchWarehouses = async () => {
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      params.append('includeInactive', 'true') // Include inactive warehouses for management
      
      const res = await fetch(`/api/admin/warehouses?${params}`)
      if (res.ok) {
        const data = await res.json()
        setWarehouses(data.warehouses || [])
      }
    } catch (error) {
      console.error('Failed to fetch warehouses:', error)
    }
  }

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchProducts()
    }, 300)
    return () => clearTimeout(timeoutId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, filters])

  const handleStockUpdate = async () => {
    if (!selectedProduct || !stockQuantity) return

    const quantity = parseInt(stockQuantity)
    if (isNaN(quantity) || quantity <= 0) return

    const adjustment = stockAction === 'add' ? quantity : -quantity

    try {
      const res = await fetch('/api/admin/stock', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProduct.id,
          quantity: adjustment,
          location: (selectedCountry && selectedCountry !== '__all__') || (selectedCity && selectedCity !== '__all__') ? {
            country: selectedCountry && selectedCountry !== '__all__' ? selectedCountry : undefined,
            city: selectedCity === '__other__' ? customCity : (selectedCity && selectedCity !== '__all__' ? selectedCity : undefined),
          } : undefined,
        }),
      })

      if (res.ok) {
        await fetchProducts()
        setStockDialogOpen(false)
        setStockQuantity('')
        setSelectedCountry('')
        setSelectedCity('')
        setCustomCity('')
        setSelectedProduct(null)
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to update stock')
      }
    } catch (error) {
      console.error('Failed to update stock:', error)
      alert('Failed to update stock')
    }
  }

  const openStockDialog = (product: Product, action: 'add' | 'remove') => {
    setSelectedProduct(product)
    setStockAction(action)
    setStockDialogOpen(true)
    setStockQuantity('')
    setSelectedCountry('')
    setSelectedCity('')
    setCustomCity('')
  }

  const getTotalStock = (product: Product) => {
    if (product.variants && product.variants.length > 0) {
      return product.variants.reduce((sum, v) => sum + v.stockQty, 0)
    }
    return product.stockQty
  }

  const getFirstImage = (product: Product): string | null => {
    // Try media first, then fallback to images for backward compatibility
    if (product.media && product.media.length > 0) {
      return product.media[0].url
    }
    if (product.images && product.images.length > 0) {
      return product.images[0]
    }
    return null
  }


  const filteredProducts = useMemo(() => {
    // Products are already filtered by the API, but we can add client-side filtering if needed
    return products
  }, [products])

  const activeFiltersCount = useMemo(() => {
    let count = 0
    if (filters.status) count++
    if (filters.stockStatus) count++
    if (filters.priceMin || filters.priceMax) count++
    if (filters.material) count++
    if (filters.origin) count++
    if (filters.hasVariants) count++
    if (filters.warehouseId) count++
    return count
  }, [filters])

  const clearFilters = () => {
    setFilters({
      status: '',
      stockStatus: '',
      priceMin: '',
      priceMax: '',
      material: '',
      origin: '',
      hasVariants: '',
      warehouseId: '',
      sortBy: 'createdAt',
      sortOrder: 'desc',
    })
  }

  const handleQuickAddSubmit = async () => {
    if (!quickProductId || !quickQuantity) return

    const quantityInt = parseInt(quickQuantity, 10)
    if (Number.isNaN(quantityInt) || quantityInt <= 0) return

    const adjustment = quickAction === 'add' ? quantityInt : -quantityInt

    try {
      let res: Response

      if (quickVariantId) {
        res = await fetch('/api/admin/stock/variant', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            variantId: quickVariantId,
            quantity: adjustment,
            warehouseId: quickWarehouseId || undefined,
          }),
        })
      } else {
        res = await fetch('/api/admin/stock', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: quickProductId,
            quantity: adjustment,
            warehouseId: quickWarehouseId || undefined,
          }),
        })
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        alert(data.error || 'Failed to update stock')
        return
      }

      await fetchProducts()
      setQuickSheetOpen(false)
      setQuickProductId('')
      setQuickVariantId('')
      setQuickWarehouseId('')
      setQuickQuantity('')
      setQuickAction('add')
    } catch (err) {
      console.error('Quick add stock failed:', err)
      alert('Failed to update stock')
    }
  }

  if (loading && products.length === 0) {
    return <div className="text-center py-8 text-neutral-500 font-medium">Loading stock...</div>
  }

  const handleSaveWarehouse = async () => {
    if (!warehouseFormData.name || !warehouseFormData.country || !warehouseFormData.city) {
      alert('Please fill in all required fields')
      return
    }

    try {
      const sel = getTenantSelection()
      const body: any = {
        ...warehouseFormData,
      }
      if (sel.mode === 'one') {
        body.tenantId = sel.tenantId
      }

      const url = editingWarehouse 
        ? `/api/admin/warehouses`
        : `/api/admin/warehouses`
      const method = editingWarehouse ? 'PATCH' : 'POST'

      if (editingWarehouse) {
        body.id = editingWarehouse
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        await fetchWarehouses()
        setWarehouseDialogOpen(false)
        setWarehouseFormData({ name: '', country: '', city: '', address: '' })
        setEditingWarehouse(null)
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to save warehouse')
      }
    } catch (error) {
      console.error('Failed to save warehouse:', error)
      alert('Failed to save warehouse')
    }
  }

  const handleDeleteWarehouse = async (warehouseId: string) => {
    if (!confirm('Are you sure you want to delete this warehouse?')) return

    try {
      const res = await fetch(`/api/admin/warehouses`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: warehouseId,
          isActive: false,
        }),
      })

      if (res.ok) {
        await fetchWarehouses()
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to delete warehouse')
      }
    } catch (error) {
      console.error('Failed to delete warehouse:', error)
      alert('Failed to delete warehouse')
    }
  }

  const openWarehouseDialog = (warehouse?: typeof warehouses[0]) => {
    if (warehouse) {
      setEditingWarehouse(warehouse.id)
      setWarehouseFormData({
        name: warehouse.name,
        country: warehouse.country,
        city: warehouse.city,
        address: warehouse.address || '',
      })
    } else {
      setEditingWarehouse(null)
      setWarehouseFormData({ name: '', country: '', city: '', address: '' })
    }
    setWarehouseDialogOpen(true)
  }

  const setPageTab = (tab: PageTab) => {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === 'stock') params.delete('tab')
    else params.set('tab', tab)
    const qs = params.toString()
    router.replace(qs ? `/admin/stock?${qs}` : '/admin/stock', { scroll: false })
  }

  return (
    <div className="space-y-10">
      {/* Header - dashboard style */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Stock</h1>
          <p className="text-lg text-neutral-400 mt-2 font-medium">
            {pageTab === 'add'
              ? 'Search a product, then use Add / Remove to record a stock adjustment.'
              : pageTab === 'history'
                ? 'Timeline of stock movements across products and warehouses.'
                : 'Track and adjust inventory across products and warehouses.'}
          </p>
        </div>
        {pageTab !== 'history' && (isAddPage || activeTab === 'products') && (
          <div className="flex items-center gap-2">
            {isAddPage && (
              <Button
                variant="default"
                size="sm"
                className="rounded-xl bg-black text-white hover:bg-neutral-900"
                onClick={() => {
                  setQuickSheetOpen(true)
                }}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add stock
              </Button>
            )}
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
          </div>
        )}
      </div>

      <Tabs
        value={pageTab}
        onValueChange={(v) => setPageTab(v as PageTab)}
      >
        <TabsList className="bg-neutral-50 p-1 rounded-2xl border border-neutral-100 h-auto">
          <TabsTrigger
            value="stock"
            className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400 data-[state=active]:font-bold"
          >
            <Warehouse className="h-4 w-4 mr-2" />
            Stock
          </TabsTrigger>
          <TabsTrigger
            value="add"
            className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400 data-[state=active]:font-bold"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add stock
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400 data-[state=active]:font-bold"
          >
            <HistoryIcon className="h-4 w-4 mr-2" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-6">
          <StockHistoryPage embedded />
        </TabsContent>
      </Tabs>

      {(pageTab === 'stock' || pageTab === 'add') && (
      <Tabs
        value={isAddPage ? 'products' : activeTab}
        onValueChange={(v) => {
          if (!isAddPage) setActiveTab(v as 'products' | 'warehouses')
        }}
      >
        {!isAddPage && (
        <TabsList className="bg-neutral-50 p-1 rounded-2xl border border-neutral-100 h-auto">
          <TabsTrigger value="products" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400 data-[state=active]:font-bold">
            Products
          </TabsTrigger>
          <TabsTrigger value="warehouses" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400 data-[state=active]:font-bold">
            <Warehouse className="h-4 w-4 mr-2" />
            Warehouses ({warehouses.length})
          </TabsTrigger>
        </TabsList>
        )}

        <TabsContent value="products" className="space-y-6 mt-6">
          {/* Search and Filters */}
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <Input
                ref={searchInputRef}
                placeholder="Search products by name or slug..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Filters Panel */}
            <div className="border border-neutral-100 rounded-[2rem] bg-white shadow-sm overflow-hidden">
              <button
                onClick={() => setFiltersOpen(!filtersOpen)}
                className="w-full flex items-center justify-between p-4 hover:bg-neutral-50/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-neutral-500" />
                  <span className="font-bold text-slate-800">Filters</span>
                  {activeFiltersCount > 0 && (
                    <span className="bg-black text-white text-xs font-bold px-2 py-0.5 rounded-xl">
                      {activeFiltersCount}
                    </span>
                  )}
                </div>
                <ChevronDown className={`h-4 w-4 text-neutral-500 transition-transform ${filtersOpen ? 'rotate-180' : ''}`} />
              </button>

              {filtersOpen && (
                <div className="border-t border-neutral-100 p-4 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Status Filter */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Status</Label>
                      <Select 
                        value={filters.status || '__all__'} 
                        onValueChange={(value) => setFilters({ ...filters, status: value === '__all__' ? '' : value as any })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="All statuses" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">All statuses</SelectItem>
                          <SelectItem value="ACTIVE">Active</SelectItem>
                          <SelectItem value="DRAFT">Draft</SelectItem>
                          <SelectItem value="ARCHIVED">Archived</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Stock Status Filter */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Stock Status</Label>
                      <Select 
                        value={filters.stockStatus || '__all__'} 
                        onValueChange={(value) => setFilters({ ...filters, stockStatus: value === '__all__' ? '' : value as any })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="All stock levels" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">All stock levels</SelectItem>
                          <SelectItem value="in_stock">In Stock</SelectItem>
                          <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                          <SelectItem value="low_stock">Low Stock (&lt;10)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Has Variants Filter */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Has Variants</Label>
                      <Select 
                        value={filters.hasVariants || '__all__'} 
                        onValueChange={(value) => setFilters({ ...filters, hasVariants: value === '__all__' ? '' : value as any })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="All products" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">All products</SelectItem>
                          <SelectItem value="yes">With Variants</SelectItem>
                          <SelectItem value="no">Without Variants</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Price Range */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Min Price ({symbol})</Label>
                      <Input
                        type="number"
                        placeholder="Min"
                        value={filters.priceMin}
                        onChange={(e) => setFilters({ ...filters, priceMin: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Max Price ({symbol})</Label>
                      <Input
                        type="number"
                        placeholder="Max"
                        value={filters.priceMax}
                        onChange={(e) => setFilters({ ...filters, priceMax: e.target.value })}
                      />
                    </div>

                    {/* Warehouse Filter */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Warehouse</Label>
                      <Select value={filters.warehouseId} onValueChange={(value) => setFilters({ ...filters, warehouseId: value === '__all__' ? '' : value })}>
                        <SelectTrigger>
                          <SelectValue placeholder="All warehouses" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">All warehouses</SelectItem>
                          {warehouses.map((warehouse) => (
                            <SelectItem key={warehouse.id} value={warehouse.id}>
                              {warehouse.name} - {warehouse.city}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Material Filter */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Material</Label>
                      <Input
                        placeholder="Filter by material"
                        value={filters.material}
                        onChange={(e) => setFilters({ ...filters, material: e.target.value })}
                      />
                    </div>

                    {/* Origin/Collection Filter */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Origin/Collection</Label>
                      <Input
                        placeholder="Filter by origin"
                        value={filters.origin}
                        onChange={(e) => setFilters({ ...filters, origin: e.target.value })}
                      />
                    </div>

                    {/* Sort By */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Sort By</Label>
                      <Select value={filters.sortBy} onValueChange={(value) => setFilters({ ...filters, sortBy: value as any })}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="createdAt">Date Created</SelectItem>
                          <SelectItem value="title">Title</SelectItem>
                          <SelectItem value="stockQty">Stock Quantity</SelectItem>
                          <SelectItem value="priceInt">Price</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Sort Order */}
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-neutral-500">Order</Label>
                      <Select value={filters.sortOrder} onValueChange={(value) => setFilters({ ...filters, sortOrder: value as any })}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="desc">Descending</SelectItem>
                          <SelectItem value="asc">Ascending</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Clear Filters Button */}
                  {activeFiltersCount > 0 && (
                    <div className="flex justify-end pt-2 border-t border-neutral-100">
                      <Button variant="outline" size="sm" onClick={clearFilters}>
                        <X className="h-4 w-4 mr-2" />
                        Clear All Filters
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

      {/* Error Display */}
      {error && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-red-600 font-medium mb-2">Error loading products</p>
            <p className="text-sm text-neutral-500">{error}</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => fetchProducts()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Products Display */}
      {!error && (
        <>
          {filteredProducts.length === 0 && !loading ? (
            <Card>
              <CardContent className="py-12 text-center text-neutral-500 font-medium">
                <p className="mb-2">No products found</p>
                <p className="text-sm text-neutral-400">
                  {searchQuery ? 'Try adjusting your search query' : 'Create products to manage stock'}
                </p>
              </CardContent>
            </Card>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((product) => {
            const totalStock = getTotalStock(product)
            const imageUrl = getFirstImage(product)
            return (
              <Card key={product.id} className="overflow-hidden rounded-2xl border border-neutral-100 shadow-sm cursor-pointer hover:shadow-md transition-shadow" onClick={() => {
                setSelectedProductId(product.id)
                setInventoryDetailOpen(true)
              }}>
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
                  <h3 className="font-bold text-slate-800 mb-1 line-clamp-2">
                    {product.title}
                  </h3>
                  <p className="text-sm text-neutral-500 mb-3">{product.slug}</p>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-slate-700">
                      Stock: <span className={totalStock > 0 ? 'text-emerald-600' : 'text-rose-600'}>{totalStock}</span>
                    </span>
                    <span className="text-sm font-bold text-slate-800">
                      {formatCurrency(product.priceInt)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700"
                      onClick={(e) => {
                        e.stopPropagation()
                        openStockDialog(product, 'add')
                      }}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700"
                      onClick={(e) => {
                        e.stopPropagation()
                        openStockDialog(product, 'remove')
                      }}
                    >
                      <Minus className="h-4 w-4 mr-1" />
                      Remove
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
            </div>
          ) : (
            <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-neutral-100">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-bold text-neutral-400">Product</th>
                  <th className="px-4 py-3 text-left text-sm font-bold text-neutral-400">Stock</th>
                  <th className="px-4 py-3 text-left text-sm font-bold text-neutral-400">Price</th>
                  <th className="px-4 py-3 text-right text-sm font-bold text-neutral-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
          {filteredProducts.map((product) => {
            const totalStock = getTotalStock(product)
            const imageUrl = getFirstImage(product)
            return (
                    <tr key={product.id} className="hover:bg-neutral-50/50 cursor-pointer" onClick={() => {
                      setSelectedProductId(product.id)
                      setInventoryDetailOpen(true)
                    }}>
                      <td className="px-4 py-4">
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
                      </td>
                      <td className="px-4 py-4">
                        <span className={totalStock > 0 ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
                          {totalStock}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-slate-800 font-bold">
                        {formatCurrency(product.priceInt)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700"
                            onClick={(e) => {
                              e.stopPropagation()
                              openStockDialog(product, 'add')
                            }}
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Add
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700"
                            onClick={(e) => {
                              e.stopPropagation()
                              openStockDialog(product, 'remove')
                            }}
                          >
                            <Minus className="h-4 w-4 mr-1" />
                            Remove
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-xl text-slate-600"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedProductId(product.id)
                              setInventoryDetailOpen(true)
                            }}
                            title="View inventory details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
          )}
        </>
      )}
        </TabsContent>

        {/* Warehouses Tab */}
        <TabsContent value="warehouses" className="space-y-6 mt-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader className="px-8 pt-8">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-2xl font-bold text-slate-800">Warehouses</CardTitle>
                  <CardDescription className="text-neutral-400 font-medium">
                    Manage warehouses for tracking stock by location
                  </CardDescription>
                </div>
                <Button onClick={() => openWarehouseDialog()} className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Warehouse
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {warehouses.length === 0 ? (
                <div className="py-12 text-center">
                  <Warehouse className="h-12 w-12 mx-auto text-neutral-400 mb-3" />
                  <p className="text-neutral-500 font-medium mb-2">No warehouses found</p>
                  <p className="text-sm text-neutral-400 mb-4">
                    Create warehouses to track stock by location
                  </p>
                  <Button onClick={() => openWarehouseDialog()} className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold">
                    <Plus className="h-4 w-4 mr-2" />
                    Create First Warehouse
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {warehouses.map((warehouse) => (
                    <Card key={warehouse.id} className="relative">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <h3 className="font-bold text-slate-800 mb-1">
                              {warehouse.name}
                            </h3>
                            <div className="flex items-center gap-2 text-sm text-slate-600 mb-1">
                              <MapPin className="h-4 w-4" />
                              <span>{warehouse.city}, {warehouse.country}</span>
                            </div>
                            {warehouse.address && (
                              <p className="text-xs text-neutral-500">{warehouse.address}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => openWarehouseDialog(warehouse)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                              onClick={() => handleDeleteWarehouse(warehouse.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 pt-3 border-t">
                          <span className={`text-xs font-bold px-2 py-1 rounded-xl ${
                            warehouse.isActive 
                              ? 'bg-emerald-50 text-emerald-700' 
                              : 'bg-neutral-100 text-neutral-600'
                          }`}>
                            {warehouse.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      )}

      {/* Stock Update Dialog */}
      <Dialog open={stockDialogOpen} onOpenChange={setStockDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {stockAction === 'add' ? 'Add Stock' : 'Remove Stock'}
            </DialogTitle>
            <DialogDescription>
              {selectedProduct && `Update stock for: ${selectedProduct.title}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                placeholder="Enter quantity"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">
                <MapPin className="h-4 w-4 inline mr-1" />
                Location (Optional)
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="country" className="text-xs text-gray-500">Country</Label>
                  <Select value={selectedCountry || '__all__'} onValueChange={(value) => setSelectedCountry(value === '__all__' ? '' : value)}>
                    <SelectTrigger id="country">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All locations</SelectItem>
                      {countries.map((country) => (
                        <SelectItem key={country} value={country}>
                          {country}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="city" className="text-xs text-gray-500">City</Label>
                  <Select
                    value={selectedCity || '__all__'}
                    onValueChange={(value) => setSelectedCity(value === '__all__' ? '' : value)}
                    disabled={!selectedCountry || selectedCountry === '__all__'}
                  >
                    <SelectTrigger id="city">
                      <SelectValue placeholder="Select city" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">All cities</SelectItem>
                      {selectedCountry && selectedCountry !== '__all__' && citiesByCountry[selectedCountry]?.filter(city => city !== 'Other').map((city) => (
                        <SelectItem key={city} value={city}>
                          {city}
                        </SelectItem>
                      ))}
                      {selectedCountry && selectedCountry !== '__all__' && citiesByCountry[selectedCountry]?.includes('Other') && (
                        <SelectItem value="__other__">Other</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {selectedCity === '__other__' && (
                <div className="space-y-2">
                  <Label htmlFor="customCity" className="text-xs text-gray-500">Custom City</Label>
                  <Input
                    id="customCity"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="Enter city name"
                  />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStockDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleStockUpdate} disabled={!stockQuantity}>
              {stockAction === 'add' ? 'Add Stock' : 'Remove Stock'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Product Inventory Detail Dialog */}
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

      {/* Warehouse Dialog */}
      <Dialog open={warehouseDialogOpen} onOpenChange={setWarehouseDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingWarehouse ? 'Edit Warehouse' : 'Create Warehouse'}
            </DialogTitle>
            <DialogDescription>
              {editingWarehouse 
                ? 'Update warehouse information'
                : 'Add a new warehouse to track stock by location'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="warehouse-name">Warehouse Name *</Label>
              <Input
                id="warehouse-name"
                value={warehouseFormData.name}
                onChange={(e) => setWarehouseFormData({ ...warehouseFormData, name: e.target.value })}
                placeholder="e.g., Casablanca Main Warehouse"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="warehouse-country">Country *</Label>
                <Select
                  value={warehouseFormData.country}
                  onValueChange={(value) => {
                    setWarehouseFormData({ ...warehouseFormData, country: value, city: '' })
                  }}
                >
                  <SelectTrigger id="warehouse-country">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries.map((country) => (
                      <SelectItem key={country} value={country}>
                        {country}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="warehouse-city">City *</Label>
                {warehouseFormData.country === 'Other' ? (
                  <Input
                    id="warehouse-city"
                    value={warehouseFormData.city}
                    onChange={(e) => setWarehouseFormData({ ...warehouseFormData, city: e.target.value })}
                    placeholder="Enter city"
                    required
                  />
                ) : (
                  <>
                    <Select
                      value={warehouseFormData.city.startsWith('__other__') ? '__other__' : warehouseFormData.city}
                      onValueChange={(value) => {
                        if (value === '__other__') {
                          setWarehouseFormData({ ...warehouseFormData, city: '__other__' })
                        } else {
                          setWarehouseFormData({ ...warehouseFormData, city: value })
                        }
                      }}
                      disabled={!warehouseFormData.country}
                    >
                      <SelectTrigger id="warehouse-city">
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {warehouseFormData.country && citiesByCountry[warehouseFormData.country]?.filter(city => city !== 'Other').map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                        {warehouseFormData.country && citiesByCountry[warehouseFormData.country]?.includes('Other') && (
                          <SelectItem value="__other__">Other</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    {warehouseFormData.city === '__other__' && (
                      <div className="mt-2">
                        <Input
                          id="warehouse-city-custom"
                          value=""
                          onChange={(e) => setWarehouseFormData({ ...warehouseFormData, city: e.target.value })}
                          placeholder="Enter city name"
                          required
                        />
                      </div>
                    )}
                  </>
                )}
                {warehouseFormData.country && !citiesByCountry[warehouseFormData.country] && warehouseFormData.country !== 'Other' && (
                  <Input
                    id="warehouse-city"
                    value={warehouseFormData.city}
                    onChange={(e) => setWarehouseFormData({ ...warehouseFormData, city: e.target.value })}
                    placeholder="Enter city"
                    required
                  />
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="warehouse-address">Address (Optional)</Label>
              <Input
                id="warehouse-address"
                value={warehouseFormData.address}
                onChange={(e) => setWarehouseFormData({ ...warehouseFormData, address: e.target.value })}
                placeholder="Street address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setWarehouseDialogOpen(false)
              setWarehouseFormData({ name: '', country: '', city: '', address: '' })
              setEditingWarehouse(null)
            }}>
              Cancel
            </Button>
            <Button onClick={handleSaveWarehouse}>
              {editingWarehouse ? 'Update' : 'Create'} Warehouse
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Add Stock Sheet (Add Stock page) */}
      {isAddPage && (
        <Sheet open={quickSheetOpen} onOpenChange={setQuickSheetOpen}>
          <SheetContent side="right" className="w-[70vw] max-w-none p-0 flex flex-col bg-neutral-50">
            <SheetHeader className="px-6 pt-5 pb-3 border-b border-neutral-100 bg-white">
              <SheetTitle className="text-lg font-semibold text-slate-900">Add stock</SheetTitle>
              <SheetDescription className="text-sm text-neutral-500">
                Choose a product, optional warehouse, and quantity to record an incoming or outgoing stock movement.
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-neutral-500">Action</Label>
                <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-50 p-1">
                  <button
                    type="button"
                    className={`px-3 py-1.5 text-xs font-semibold rounded-full ${
                      quickAction === 'add'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-neutral-600'
                    }`}
                    onClick={() => setQuickAction('add')}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    className={`px-3 py-1.5 text-xs font-semibold rounded-full ${
                      quickAction === 'remove'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-neutral-600'
                    }`}
                    onClick={() => setQuickAction('remove')}
                  >
                    Remove
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-neutral-500">Product</Label>
                <Select
                  value={quickProductId}
                  onValueChange={(value) => {
                    setQuickProductId(value)
                    setQuickVariantId('')
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((product) => {
                      const thumb = getFirstImage(product)
                      return (
                        <SelectItem key={product.id} value={product.id}>
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 flex-shrink-0 rounded-md border border-neutral-200 bg-neutral-50 overflow-hidden">
                              {thumb ? (
                                <Image
                                  src={thumb}
                                  alt={product.title}
                                  width={32}
                                  height={32}
                                  className="h-full w-full object-cover"
                                  unoptimized={thumb.includes('supabase.co')}
                                />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-[10px] text-neutral-400">
                                  No image
                                </div>
                              )}
                            </div>
                            <div className="flex flex-col text-left">
                              <span className="text-sm font-medium text-slate-900 line-clamp-1">
                                {product.title}
                              </span>
                              <span className="text-xs text-neutral-500 line-clamp-1">
                                {product.slug}
                              </span>
                            </div>
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              {quickProductId && (() => {
                const product = products.find((p) => p.id === quickProductId)
                if (!product || !product.variants || product.variants.length === 0) return null
                return (
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-neutral-500">Variant</Label>
                    <Select
                      value={quickVariantId}
                      onValueChange={(value) => setQuickVariantId(value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a variant" />
                      </SelectTrigger>
                      <SelectContent>
                        {product.variants.map((variant) => (
                          <SelectItem key={variant.id} value={variant.id}>
                            {variant.name} · stock {variant.stockQty}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )
              })()}

              <div className="space-y-2">
                <Label className="text-xs font-bold text-neutral-500">Warehouse (optional)</Label>
                <Select
                  value={quickWarehouseId || '__none__'}
                  onValueChange={(value) =>
                    setQuickWarehouseId(value === '__none__' ? '' : value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All warehouses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">General stock</SelectItem>
                    {warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name} – {warehouse.city}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="quick-quantity" className="text-xs font-bold text-neutral-500">
                  Quantity
                </Label>
                <Input
                  id="quick-quantity"
                  type="number"
                  min={1}
                  value={quickQuantity}
                  onChange={(e) => setQuickQuantity(e.target.value)}
                  placeholder="Enter quantity"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuickSheetOpen(false)
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleQuickAddSubmit}
                  disabled={!quickProductId || !quickQuantity}
                >
                  Save movement
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}

