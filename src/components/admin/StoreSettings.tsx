'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Save, Loader2, Plus, Trash2, Globe } from 'lucide-react'
import { toast } from 'sonner'
import { getTenantSelection } from '@/lib/tenant-client'

interface StoreSettings {
  // Basic Info
  name: string
  slug: string
  description: string | null
  locale: string
  // Currency
  currency: string
  currencySymbol: string | null
  currencyPosition: string
  // Contact
  contactEmail: string | null
  contactPhone: string | null
  contactAddress: string | null
  contactCity: string | null
  contactCountry: string | null
  storeCategory: string | null
  confirmationFeePerDelivered: number
  // Shipping
  freeShippingThreshold: number | null
  defaultShippingFee: number
  // Tax
  taxRate: number
  taxIncluded: boolean
  // Payment
  paymentMethods: {
    cod?: boolean
    bank_transfer?: boolean
    mobile_money?: boolean
  }
  // Store
  minimumOrderAmount: number
  storeHours: any
  // Branding
  logoUrl: string | null
  faviconUrl: string | null
  brandColors: any
  // Social
  socialMedia: {
    facebook?: string
    instagram?: string
    twitter?: string
    tiktok?: string
    youtube?: string
  }
  // Email
  emailNotifications: {
    orderConfirmation?: boolean
    orderShipped?: boolean
    orderDelivered?: boolean
  }
  // Domains
  domains?: Array<{
    id: string
    domain: string
    isPrimary: boolean
    verifiedAt: string | null
  }>
  primaryDomain?: string | null
}

const CURRENCIES = [
  { code: 'MAD', symbol: 'MAD', name: 'Moroccan Dirham' },
  { code: 'XOF', symbol: 'CFA', name: 'West African CFA Franc' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
]

const LOCALES = [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'العربية' },
]

export function StoreSettings() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState<StoreSettings | null>(null)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [newDomain, setNewDomain] = useState('')
  const [addingDomain, setAddingDomain] = useState(false)

  useEffect(() => {
    fetchSettings()
    
    // Listen for tenant changes
    const handleTenantChange = () => {
      fetchSettings()
    }
    window.addEventListener('cg-tenant-changed', handleTenantChange)
    
    return () => {
      window.removeEventListener('cg-tenant-changed', handleTenantChange)
    }
  }, [])

  const fetchSettings = async () => {
    try {
      // Get current tenant
      const sel = getTenantSelection()
      let targetTenantId: string | null = null

      if (sel.mode === 'one') {
        targetTenantId = sel.tenantId
      } else {
        // Get user's tenant
        const meRes = await fetch('/api/admin/me')
        const meData = await meRes.json()
        if (meData.user?.tenantId) {
          targetTenantId = meData.user.tenantId
        }
      }

      if (!targetTenantId) {
        toast.error('Please select a tenant first')
        return
      }

      setTenantId(targetTenantId)

      const res = await fetch(`/api/admin/tenants/${targetTenantId}`)
      if (res.ok) {
        const data = await res.json()
        const tenant = data.tenant
        setSettings({
          name: tenant.name || '',
          slug: tenant.slug || '',
          description: tenant.description || null,
          locale: tenant.locale || 'fr',
          currency: tenant.currency || 'XOF',
          currencySymbol: tenant.currencySymbol || null,
          currencyPosition: tenant.currencyPosition || 'after',
          contactEmail: tenant.contactEmail || null,
          contactPhone: tenant.contactPhone || null,
          contactAddress: tenant.contactAddress || null,
          contactCity: tenant.contactCity || null,
          contactCountry: tenant.contactCountry || null,
          storeCategory: tenant.storeCategory || null,
          confirmationFeePerDelivered: tenant.confirmationFeePerDelivered || 0,
          freeShippingThreshold: tenant.freeShippingThreshold || null,
          defaultShippingFee: tenant.defaultShippingFee || 0,
          taxRate: tenant.taxRate || 0,
          taxIncluded: tenant.taxIncluded || false,
          paymentMethods: tenant.paymentMethods || { cod: true },
          minimumOrderAmount: tenant.minimumOrderAmount || 0,
          storeHours: tenant.storeHours || null,
          logoUrl: tenant.logoUrl || null,
          faviconUrl: tenant.faviconUrl || null,
          brandColors: tenant.brandColors || null,
          socialMedia: tenant.socialMedia || {},
          emailNotifications: tenant.emailNotifications || { orderConfirmation: true, orderShipped: true, orderDelivered: true },
          domains: tenant.domains || [],
          primaryDomain: tenant.primaryDomain || null,
        })
      }
    } catch (error) {
      console.error('Failed to fetch settings:', error)
      toast.error('Failed to load settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!settings || !tenantId) return

    setSaving(true)
    try {
      // Clean up empty strings and convert to null for optional fields
      const payload: any = { ...settings }
      
      // Convert empty strings to null for nullable fields
      if (payload.description === '') payload.description = null
      if (payload.currencySymbol === '') payload.currencySymbol = null
      if (payload.contactEmail === '') payload.contactEmail = null
      if (payload.contactPhone === '') payload.contactPhone = null
      if (payload.contactAddress === '') payload.contactAddress = null
      if (payload.contactCity === '') payload.contactCity = null
      if (payload.contactCountry === '') payload.contactCountry = null
      if (payload.logoUrl === '') payload.logoUrl = null
      if (payload.faviconUrl === '') payload.faviconUrl = null
      
      // Clean social media URLs
      if (payload.socialMedia) {
        Object.keys(payload.socialMedia).forEach(key => {
          if (payload.socialMedia[key] === '') {
            delete payload.socialMedia[key]
          }
        })
      }

      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const responseData = await res.json()

      if (res.ok) {
        // Update primaryDomain if changed and it exists in domains
        if (payload.primaryDomain !== settings.primaryDomain && payload.primaryDomain) {
          const domainExists = settings.domains?.find(d => d.domain === payload.primaryDomain)
          if (domainExists && !domainExists.isPrimary) {
            try {
              await fetch(`/api/admin/tenants/${tenantId}/domains`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  domain: payload.primaryDomain,
                  isPrimary: true,
                }),
              })
            } catch (error) {
              console.error('Failed to update primary domain:', error)
            }
          }
        }

        toast.success('Settings saved successfully')
        // Refresh settings to get updated domain list
        await fetchSettings()
      } else {
        const errorMsg = responseData.error || 'Failed to save settings'
        const details = responseData.details ? `: ${JSON.stringify(responseData.details)}` : ''
        toast.error(`${errorMsg}${details}`)
        console.error('Save error:', responseData)
      }
    } catch (error: any) {
      console.error('Failed to save settings:', error)
      toast.error(`Failed to save settings: ${error.message || 'Unknown error'}`)
    } finally {
      setSaving(false)
    }
  }

  const handleAddDomain = async () => {
    if (!newDomain.trim() || !tenantId) return

    setAddingDomain(true)
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}/domains`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: newDomain.trim(),
          isPrimary: !settings?.domains || settings.domains.length === 0,
        }),
      })

      if (res.ok) {
        toast.success('Domain added successfully')
        setNewDomain('')
        await fetchSettings() // Refresh settings
      } else {
        const error = await res.json()
        toast.error(error.error || 'Failed to add domain')
      }
    } catch (error: any) {
      console.error('Failed to add domain:', error)
      toast.error(`Failed to add domain: ${error.message || 'Unknown error'}`)
    } finally {
      setAddingDomain(false)
    }
  }

  const handleRemoveDomain = async (domain: string) => {
    if (!tenantId || !confirm(`Are you sure you want to remove ${domain}?`)) return

    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}/domains?domain=${encodeURIComponent(domain)}`, {
        method: 'DELETE',
      })

      if (res.ok) {
        toast.success('Domain removed successfully')
        await fetchSettings() // Refresh settings
      } else {
        const error = await res.json()
        toast.error(error.error || 'Failed to remove domain')
      }
    } catch (error: any) {
      console.error('Failed to remove domain:', error)
      toast.error(`Failed to remove domain: ${error.message || 'Unknown error'}`)
    }
  }

  const handleSetPrimary = async (domain: string) => {
    if (!tenantId) return

    try {
      // First add the domain as primary if it doesn't exist
      const res = await fetch(`/api/admin/tenants/${tenantId}/domains`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain,
          isPrimary: true,
        }),
      })

      if (res.ok) {
        toast.success('Primary domain updated')
        await fetchSettings() // Refresh settings
      } else {
        // If domain already exists, update via tenant settings
        const updateRes = await fetch(`/api/admin/tenants/${tenantId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            primaryDomain: domain,
          }),
        })

        if (updateRes.ok) {
          toast.success('Primary domain updated')
          await fetchSettings() // Refresh settings
        } else {
          const error = await updateRes.json()
          toast.error(error.error || 'Failed to set primary domain')
        }
      }
    } catch (error: any) {
      console.error('Failed to set primary domain:', error)
      toast.error(`Failed to set primary domain: ${error.message || 'Unknown error'}`)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-neutral-500" />
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="text-center py-20">
        <p className="text-neutral-500 font-medium">Please select a tenant to manage settings</p>
      </div>
    )
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Store Settings</h1>
          <p className="text-lg text-neutral-400 mt-2 font-medium">Configure your store and tenant.</p>
        </div>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold shadow-sm"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </>
          )}
        </Button>
      </div>

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList className="bg-neutral-50 p-1 rounded-2xl border border-neutral-100 h-auto flex flex-wrap gap-1">
          <TabsTrigger value="general" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">General</TabsTrigger>
          <TabsTrigger value="currency" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Currency & Locale</TabsTrigger>
          <TabsTrigger value="contact" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Contact Info</TabsTrigger>
          <TabsTrigger value="shipping" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Shipping & Tax</TabsTrigger>
          <TabsTrigger value="payment" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Payment</TabsTrigger>
          <TabsTrigger value="domains" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Domains</TabsTrigger>
          <TabsTrigger value="branding" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Branding</TabsTrigger>
          <TabsTrigger value="social" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Social Media</TabsTrigger>
          <TabsTrigger value="notifications" className="rounded-xl data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm font-bold text-neutral-400">Notifications</TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader className="px-8 pt-8">
              <CardTitle className="text-2xl font-bold text-slate-800">Store Information</CardTitle>
              <CardDescription className="text-neutral-400 font-medium">Basic information about your store</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="name">Store Name *</Label>
                <Input
                  id="name"
                  value={settings.name}
                  onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                  placeholder="My Store"
                />
              </div>
              <div>
                <Label htmlFor="slug">Store Slug</Label>
                <Input
                  id="slug"
                  value={settings.slug}
                  disabled
                  className="bg-neutral-50"
                />
                <p className="text-xs text-gray-500 mt-1">Slug cannot be changed</p>
              </div>
              <div>
                <Label htmlFor="description">Store Description</Label>
                <Textarea
                  id="description"
                  value={settings.description || ''}
                  onChange={(e) => setSettings({ ...settings, description: e.target.value || null })}
                  placeholder="Describe your store..."
                  rows={4}
                />
              </div>
              <div>
                <Label htmlFor="minimumOrder">
                  Minimum Order Amount ({settings.currencySymbol || settings.currency})
                </Label>
                <Input
                  id="minimumOrder"
                  type="number"
                  step="0.01"
                  min="0"
                  value={(settings.minimumOrderAmount / 100).toFixed(2)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      minimumOrderAmount: Math.round((parseFloat(e.target.value) || 0) * 100),
                    })
                  }
                  placeholder="0.00"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Currency & Locale */}
        <TabsContent value="currency" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Currency Settings</CardTitle>
              <CardDescription>Configure currency and display format</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="currency">Currency</Label>
                <Select
                  value={settings.currency}
                  onValueChange={(value) => {
                    const selected = CURRENCIES.find(c => c.code === value)
                    setSettings({
                      ...settings,
                      currency: value,
                      currencySymbol: selected?.symbol || value,
                    })
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((curr) => (
                      <SelectItem key={curr.code} value={curr.code}>
                        {curr.symbol} - {curr.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="currencySymbol">Currency Symbol</Label>
                <Input
                  id="currencySymbol"
                  value={settings.currencySymbol || ''}
                  onChange={(e) => setSettings({ ...settings, currencySymbol: e.target.value || null })}
                  placeholder="CFA"
                />
              </div>
              <div>
                <Label htmlFor="currencyPosition">Currency Position</Label>
                <Select
                  value={settings.currencyPosition}
                  onValueChange={(value) => setSettings({ ...settings, currencyPosition: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="before">Before amount (€100)</SelectItem>
                    <SelectItem value="after">After amount (100 CFA)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="locale">Language</Label>
                <Select
                  value={settings.locale}
                  onValueChange={(value) => setSettings({ ...settings, locale: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LOCALES.map((loc) => (
                      <SelectItem key={loc.code} value={loc.code}>
                        {loc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Contact Info */}
        <TabsContent value="contact" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
              <CardDescription>Store contact details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="contactEmail">Email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  value={settings.contactEmail || ''}
                  onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value || null })}
                  placeholder="contact@store.com"
                />
              </div>
              <div>
                <Label htmlFor="contactPhone">Phone</Label>
                <Input
                  id="contactPhone"
                  type="tel"
                  value={settings.contactPhone || ''}
                  onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value || null })}
                  placeholder="+212 6XX XXX XXX"
                />
              </div>
              <div>
                <Label htmlFor="contactAddress">Address</Label>
                <Input
                  id="contactAddress"
                  value={settings.contactAddress || ''}
                  onChange={(e) => setSettings({ ...settings, contactAddress: e.target.value || null })}
                  placeholder="123 Main Street"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="contactCity">City</Label>
                  <Input
                    id="contactCity"
                    value={settings.contactCity || ''}
                    onChange={(e) => setSettings({ ...settings, contactCity: e.target.value || null })}
                    placeholder="Casablanca"
                  />
                </div>
                <div>
                  <Label htmlFor="contactCountry">Country</Label>
                  <Input
                    id="contactCountry"
                    value={settings.contactCountry || ''}
                    onChange={(e) => setSettings({ ...settings, contactCountry: e.target.value || null })}
                    placeholder="Morocco"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Shipping & Tax */}
        <TabsContent value="shipping" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Shipping Settings</CardTitle>
              <CardDescription>Configure shipping fees and thresholds</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="defaultShippingFee">
                  Extra delivery fee default ({settings.currencySymbol || settings.currency})
                </Label>
                <Input
                  id="defaultShippingFee"
                  type="number"
                  step="0.01"
                  min="0"
                  value={(settings.defaultShippingFee / 100).toFixed(2)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultShippingFee: Math.round((parseFloat(e.target.value) || 0) * 100),
                    })
                  }
                  placeholder="0.00"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Usually leave at 0 — product price includes livraison. Call center can add extras on an order when needed.
                </p>
              </div>
              <div>
                <Label htmlFor="confirmationFeePerDelivered">
                  Confirmation fee per delivered ({settings.currencySymbol || settings.currency})
                </Label>
                <Input
                  id="confirmationFeePerDelivered"
                  type="number"
                  step="0.01"
                  min="0"
                  value={(settings.confirmationFeePerDelivered / 100).toFixed(2)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      confirmationFeePerDelivered: Math.round(
                        (parseFloat(e.target.value) || 0) * 100
                      ),
                    })
                  }
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="storeCategory">Store category</Label>
                <Input
                  id="storeCategory"
                  value={settings.storeCategory || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      storeCategory: e.target.value || null,
                    })
                  }
                  placeholder="fashion, cosmetics, electronics…"
                />
              </div>
              <div>
                <Label htmlFor="freeShippingThreshold">
                  Free Shipping Threshold ({settings.currencySymbol || settings.currency})
                </Label>
                <Input
                  id="freeShippingThreshold"
                  type="number"
                  step="0.01"
                  min="0"
                  value={
                    settings.freeShippingThreshold != null
                      ? (settings.freeShippingThreshold / 100).toFixed(2)
                      : ''
                  }
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      freeShippingThreshold:
                        e.target.value === ''
                          ? null
                          : Math.round((parseFloat(e.target.value) || 0) * 100),
                    })
                  }
                  placeholder="Leave empty for no free shipping"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Orders above this amount will have free shipping
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Tax Settings</CardTitle>
              <CardDescription>Configure tax rates</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="taxRate">Tax Rate (%)</Label>
                <Input
                  id="taxRate"
                  type="number"
                  step="0.01"
                  value={settings.taxRate * 100}
                  onChange={(e) => setSettings({ ...settings, taxRate: (parseFloat(e.target.value) || 0) / 100 })}
                  placeholder="0"
                />
                <p className="text-xs text-gray-500 mt-1">Enter as percentage (e.g., 20 for 20%)</p>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="taxIncluded">Tax Included in Prices</Label>
                  <p className="text-xs text-gray-500">Prices already include tax</p>
                </div>
                <Switch
                  id="taxIncluded"
                  checked={settings.taxIncluded}
                  onCheckedChange={(checked) => setSettings({ ...settings, taxIncluded: checked })}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payment Methods */}
        <TabsContent value="payment" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Payment Methods</CardTitle>
              <CardDescription>Enable or disable payment methods</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="cod">Cash on Delivery (COD)</Label>
                  <p className="text-xs text-gray-500">Pay when you receive the order</p>
                </div>
                <Switch
                  id="cod"
                  checked={settings.paymentMethods.cod ?? true}
                  onCheckedChange={(checked) => setSettings({
                    ...settings,
                    paymentMethods: { ...settings.paymentMethods, cod: checked },
                  })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="bank_transfer">Bank Transfer</Label>
                  <p className="text-xs text-gray-500">Direct bank transfer</p>
                </div>
                <Switch
                  id="bank_transfer"
                  checked={settings.paymentMethods.bank_transfer ?? false}
                  onCheckedChange={(checked) => setSettings({
                    ...settings,
                    paymentMethods: { ...settings.paymentMethods, bank_transfer: checked },
                  })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="mobile_money">Mobile Money</Label>
                  <p className="text-xs text-gray-500">Mobile payment (Orange Money, MTN Mobile Money, etc.)</p>
                </div>
                <Switch
                  id="mobile_money"
                  checked={settings.paymentMethods.mobile_money ?? false}
                  onCheckedChange={(checked) => setSettings({
                    ...settings,
                    paymentMethods: { ...settings.paymentMethods, mobile_money: checked },
                  })}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Domains */}
        <TabsContent value="domains" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Domain Management</CardTitle>
              <CardDescription>Manage domains for your store</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="primaryDomain">Primary Domain</Label>
                <Input
                  id="primaryDomain"
                  value={settings.primaryDomain || ''}
                  onChange={(e) => setSettings({ ...settings, primaryDomain: e.target.value || null })}
                  placeholder="example.com"
                />
                <p className="text-xs text-gray-500 mt-1">
                  This is used for public site routing and canonical domain
                </p>
              </div>

              <div>
                <Label>Add Domain</Label>
                <div className="flex gap-2">
                  <Input
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder="example.com or shop.example.com"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newDomain) {
                        handleAddDomain()
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddDomain}
                    disabled={!newDomain || addingDomain}
                  >
                    {addingDomain ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Add
                      </>
                    )}
                  </Button>
                </div>
                {newDomain && (
                  <div className="mt-3 p-4 bg-amber-50/60 border border-amber-200 rounded-md">
                    <p className="text-sm font-medium text-amber-900 mb-2">DNS Configuration Required</p>
                    <p className="text-xs text-amber-800 mb-3">
                      To use <strong>{newDomain}</strong>, add the following DNS record in your domain provider:
                    </p>
                    <div className="space-y-3 text-xs bg-white p-4 rounded border border-amber-200">
                      <div>
                        <p className="font-semibold text-amber-900 mb-1">Option 1: CNAME (Recommended for subdomains)</p>
                        <div className="font-mono space-y-1 pl-2 border-l-2 border-amber-300">
                          <div><span className="text-amber-700">Type:</span> <span className="font-semibold">CNAME</span></div>
                          <div><span className="text-amber-700">Name:</span> <span className="font-semibold">{newDomain.includes('.') ? newDomain.split('.').slice(0, -2).join('.') || '@' : '@'}</span></div>
                          <div><span className="text-amber-700">Value:</span> <span className="font-semibold">{process.env.NEXT_PUBLIC_APP_DOMAIN || 'your-app-domain.com'}</span></div>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-amber-200">
                        <p className="font-semibold text-amber-900 mb-1">Option 2: A Record (For root domains)</p>
                        <div className="font-mono space-y-1 pl-2 border-l-2 border-amber-300">
                          <div><span className="text-amber-700">Type:</span> <span className="font-semibold">A</span></div>
                          <div><span className="text-blue-600">Name:</span> <span className="font-semibold">@</span></div>
                          <div><span className="text-blue-600">Value:</span> <span className="font-semibold">[Your server IP address]</span></div>
                        </div>
                        <p className="text-xs text-blue-600 mt-2 italic">
                          Contact your hosting provider for the correct IP address
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded">
                      <p className="text-xs font-medium text-yellow-900 mb-1">⚠️ Important Notes:</p>
                      <ul className="text-xs text-yellow-800 space-y-1 list-disc list-inside">
                        <li>DNS changes can take 24-48 hours to propagate</li>
                        <li>After DNS is configured, the domain will automatically work - no server restart needed</li>
                        <li>Make sure your hosting provider allows custom domains</li>
                        <li>For Vercel/Netlify: Add the domain in their dashboard first, then add the DNS record</li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <Label>Domains</Label>
                {!settings.domains || settings.domains.length === 0 ? (
                  <div className="text-sm text-gray-500 py-4 border rounded-md text-center">
                    No domains added yet
                  </div>
                ) : (
                  <div className="space-y-2">
                    {settings.domains.map((domain) => (
                      <div
                        key={domain.id}
                        className="flex items-center justify-between rounded-md border px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <Globe className="h-4 w-4 text-gray-400" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{domain.domain}</span>
                              {domain.isPrimary && (
                              <span className="rounded bg-[#D97706] text-white px-2 py-0.5 text-xs font-medium">
                                  Primary
                                </span>
                              )}
                              {domain.verifiedAt && (
                                <span className="rounded bg-green-100 text-green-800 px-2 py-0.5 text-xs">
                                  Verified
                                </span>
                              )}
                            </div>
                              {domain.verifiedAt && (
                                <p className="text-xs text-gray-500 mt-1">
                                  Verified on {new Date(domain.verifiedAt).toLocaleDateString()}
                                </p>
                              )}
                              {!domain.verifiedAt && (
                                <div className="mt-2 p-2 bg-amber-50/60 border border-amber-200 rounded text-xs">
                                  <p className="font-medium text-amber-900 mb-1">DNS Setup Required</p>
                                  <p className="text-amber-800">
                                    Add a <strong>CNAME</strong> record pointing <strong>{domain.domain}</strong> to <strong>{process.env.NEXT_PUBLIC_APP_DOMAIN || 'your-app-domain.com'}</strong>
                                  </p>
                                </div>
                              )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {!domain.isPrimary && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleSetPrimary(domain.domain)}
                            >
                              Set Primary
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveDomain(domain.domain)}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Branding */}
        <TabsContent value="branding" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Branding</CardTitle>
              <CardDescription>Store logo, favicon, and brand colors</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="logoUrl">Logo URL</Label>
                <Input
                  id="logoUrl"
                  value={settings.logoUrl || ''}
                  onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value || null })}
                  placeholder="https://example.com/logo.png"
                />
              </div>
              <div>
                <Label htmlFor="faviconUrl">Favicon URL</Label>
                <Input
                  id="faviconUrl"
                  value={settings.faviconUrl || ''}
                  onChange={(e) => setSettings({ ...settings, faviconUrl: e.target.value || null })}
                  placeholder="https://example.com/favicon.ico"
                />
              </div>
              <div>
                <Label htmlFor="brandColors">Brand Colors (JSON)</Label>
                <Textarea
                  id="brandColors"
                  value={settings.brandColors ? JSON.stringify(settings.brandColors, null, 2) : ''}
                  onChange={(e) => {
                    try {
                      const colors = e.target.value ? JSON.parse(e.target.value) : null
                      setSettings({ ...settings, brandColors: colors })
                    } catch {
                      // Invalid JSON, keep as is
                    }
                  }}
                  placeholder='{"primary": "#D97706", "secondary": "#B45309"}'
                  rows={4}
                />
                <p className="text-xs text-gray-500 mt-1">Enter as JSON object with color hex codes</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Social Media */}
        <TabsContent value="social" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Social Media</CardTitle>
              <CardDescription>Your social media profiles</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="facebook">Facebook URL</Label>
                <Input
                  id="facebook"
                  type="url"
                  value={settings.socialMedia.facebook || ''}
                  onChange={(e) => setSettings({
                    ...settings,
                    socialMedia: { ...settings.socialMedia, facebook: e.target.value || undefined },
                  })}
                  placeholder="https://facebook.com/yourpage"
                />
              </div>
              <div>
                <Label htmlFor="instagram">Instagram URL</Label>
                <Input
                  id="instagram"
                  type="url"
                  value={settings.socialMedia.instagram || ''}
                  onChange={(e) => setSettings({
                    ...settings,
                    socialMedia: { ...settings.socialMedia, instagram: e.target.value || undefined },
                  })}
                  placeholder="https://instagram.com/yourpage"
                />
              </div>
              <div>
                <Label htmlFor="twitter">Twitter URL</Label>
                <Input
                  id="twitter"
                  type="url"
                  value={settings.socialMedia.twitter || ''}
                  onChange={(e) => setSettings({
                    ...settings,
                    socialMedia: { ...settings.socialMedia, twitter: e.target.value || undefined },
                  })}
                  placeholder="https://twitter.com/yourpage"
                />
              </div>
              <div>
                <Label htmlFor="tiktok">TikTok URL</Label>
                <Input
                  id="tiktok"
                  type="url"
                  value={settings.socialMedia.tiktok || ''}
                  onChange={(e) => setSettings({
                    ...settings,
                    socialMedia: { ...settings.socialMedia, tiktok: e.target.value || undefined },
                  })}
                  placeholder="https://tiktok.com/@yourpage"
                />
              </div>
              <div>
                <Label htmlFor="youtube">YouTube URL</Label>
                <Input
                  id="youtube"
                  type="url"
                  value={settings.socialMedia.youtube || ''}
                  onChange={(e) => setSettings({
                    ...settings,
                    socialMedia: { ...settings.socialMedia, youtube: e.target.value || undefined },
                  })}
                  placeholder="https://youtube.com/@yourchannel"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications" className="space-y-6">
          <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <CardHeader>
              <CardTitle>Email Notifications</CardTitle>
              <CardDescription>Configure which emails to send to customers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="orderConfirmation">Order Confirmation</Label>
                  <p className="text-xs text-gray-500">Send email when order is placed</p>
                </div>
                <Switch
                  id="orderConfirmation"
                  checked={settings.emailNotifications.orderConfirmation ?? true}
                  onCheckedChange={(checked) => setSettings({
                    ...settings,
                    emailNotifications: { ...settings.emailNotifications, orderConfirmation: checked },
                  })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="orderShipped">Order Shipped</Label>
                  <p className="text-xs text-gray-500">Send email when order is shipped</p>
                </div>
                <Switch
                  id="orderShipped"
                  checked={settings.emailNotifications.orderShipped ?? true}
                  onCheckedChange={(checked) => setSettings({
                    ...settings,
                    emailNotifications: { ...settings.emailNotifications, orderShipped: checked },
                  })}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="orderDelivered">Order Delivered</Label>
                  <p className="text-xs text-gray-500">Send email when order is delivered</p>
                </div>
                <Switch
                  id="orderDelivered"
                  checked={settings.emailNotifications.orderDelivered ?? true}
                  onCheckedChange={(checked) => setSettings({
                    ...settings,
                    emailNotifications: { ...settings.emailNotifications, orderDelivered: checked },
                  })}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

