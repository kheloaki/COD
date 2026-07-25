'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Loader2, Plug, ExternalLink, Truck } from 'lucide-react'
import { getTenantSelection } from '@/lib/tenant-client'
import { DEFAULT_OZON_CITY_MAP } from '@/lib/ozon-city-map'

type Provider = {
  id: string
  name: string
  description: string
  docsUrl: string | null
  citiesUrl: string | null
  comingSoon?: boolean
}

type Integration = {
  id: string
  provider: string
  enabled: boolean
  customerId?: string
  apiKeyMasked?: string | null
  hasApiKey?: boolean
  defaultCityId?: string
  cityMap?: Record<string, string> | null
  cityMapJson?: string | null
  storeName?: string
  storePhone?: string
  connected?: boolean
  lastError?: string
}

export function IntegrationsPageContent() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [tenantId, setTenantId] = useState<string | null>(null)
  const [providers, setProviders] = useState<Provider[]>([])
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [selected, setSelected] = useState('ozon_express')

  const [enabled, setEnabled] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [defaultCityId, setDefaultCityId] = useState('')
  const [cityMapJson, setCityMapJson] = useState(
    () => JSON.stringify(DEFAULT_OZON_CITY_MAP, null, 2),
  )
  const [storeName, setStoreName] = useState('')
  const [storePhone, setStorePhone] = useState('')

  const ozon = useMemo(
    () => integrations.find((i) => i.provider === 'ozon_express'),
    [integrations],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.set('tenantId', sel.tenantId)
      const res = await fetch(`/api/admin/integrations?${params}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load')
      setProviders(data.providers || [])
      setIntegrations(data.integrations || [])
      setTenantId(data.tenantId || (sel.mode === 'one' ? sel.tenantId : null))

      const row = (data.integrations || []).find(
        (i: Integration) => i.provider === 'ozon_express',
      )
      if (row) {
        setEnabled(Boolean(row.enabled))
        setCustomerId(row.customerId || '')
        setApiKey('')
        setDefaultCityId(row.defaultCityId || '')
        setCityMapJson(
          row.cityMapJson
            ? (() => {
                try {
                  return JSON.stringify(JSON.parse(row.cityMapJson), null, 2)
                } catch {
                  return row.cityMapJson
                }
              })()
            : row.cityMap && Object.keys(row.cityMap).length > 0
              ? JSON.stringify(row.cityMap, null, 2)
              : JSON.stringify(DEFAULT_OZON_CITY_MAP, null, 2),
        )
        setStoreName(row.storeName || '')
        setStorePhone(row.storePhone || '')
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const onTenant = () => void load()
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [load])

  const saveOzon = async () => {
    if (!tenantId) {
      toast.error('Select a store / tenant first')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/integrations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          provider: 'ozon_express',
          enabled,
          customerId,
          apiKey: apiKey || undefined,
          defaultCityId,
          cityMapJson,
          storeName,
          storePhone,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Save failed')
      toast.success('Ozon Express saved')
      setApiKey('')
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const testOzon = async () => {
    if (!tenantId) return
    setTesting(true)
    try {
      const res = await fetch('/api/admin/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test', tenantId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Test failed')
      toast.success('Connection looks OK')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Test failed')
    } finally {
      setTesting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center p-16">
        <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
          <Plug className="h-8 w-8" />
          Integrations
        </h1>
        <p className="text-neutral-500 mt-2 max-w-2xl">
          Connect delivery companies (like Ozon Express) to create colis and
          follow parcel status for COD orders.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {providers.map((p) => {
          const connected =
            p.id === 'ozon_express' && Boolean(ozon?.connected)
          const active = selected === p.id
          return (
            <button
              key={p.id}
              type="button"
              disabled={Boolean(p.comingSoon)}
              onClick={() => setSelected(p.id)}
              className={`text-left rounded-3xl border p-5 transition ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                  : 'border-neutral-200 bg-white hover:border-neutral-400'
              } ${p.comingSoon ? 'opacity-55 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5" />
                  <span className="font-semibold">{p.name}</span>
                </div>
                {p.comingSoon ? (
                  <Badge variant="secondary">Soon</Badge>
                ) : connected ? (
                  <Badge className="bg-emerald-600">Connected</Badge>
                ) : (
                  <Badge variant="outline" className={active ? 'border-white/40 text-white' : ''}>
                    Setup
                  </Badge>
                )}
              </div>
              <p
                className={`mt-3 text-sm leading-relaxed ${
                  active ? 'text-white/75' : 'text-neutral-500'
                }`}
              >
                {p.description}
              </p>
            </button>
          )
        })}
      </div>

      {selected === 'ozon_express' && (
        <Card className="rounded-[2rem] border-neutral-100 shadow-sm">
          <CardHeader className="px-8 pt-8">
            <CardTitle className="text-2xl">Ozon Express</CardTitle>
            <CardDescription className="text-base">
              Same flow as LART SYSTEM: create a colis on Ozon, then poll
              tracking status for follow-up. City IDs:{' '}
              <a
                href="https://api.ozonexpress.ma/cities"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-slate-800 underline"
              >
                api.ozonexpress.ma/cities
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </CardDescription>
          </CardHeader>
          <CardContent className="px-8 pb-8 space-y-6">
            <div className="flex items-center justify-between rounded-2xl border border-neutral-100 bg-neutral-50 px-4 py-3">
              <div>
                <p className="font-medium text-slate-800">Enable integration</p>
                <p className="text-sm text-neutral-500">
                  When on, Delivery can push confirmed orders as Ozon colis.
                </p>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ozonCustomerId">Customer ID</Label>
                <Input
                  id="ozonCustomerId"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  placeholder="OZON_EXPRESS_CUSTOMER_ID"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ozonApiKey">
                  API key{ozon?.apiKeyMasked ? ` (${ozon.apiKeyMasked})` : ''}
                </Label>
                <Input
                  id="ozonApiKey"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    ozon?.hasApiKey
                      ? 'Leave blank to keep current key'
                      : 'OZON_EXPRESS_API_KEY'
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="defaultCityId">Default Ozon city ID</Label>
                <Input
                  id="defaultCityId"
                  value={defaultCityId}
                  onChange={(e) => setDefaultCityId(e.target.value)}
                  placeholder="e.g. 1"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="storeName">Store name (optional)</Label>
                <Input
                  id="storeName"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="storePhone">Store phone (optional)</Label>
                <Input
                  id="storePhone"
                  value={storePhone}
                  onChange={(e) => setStorePhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="cityMap">City map (JSON)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => {
                    setCityMapJson(JSON.stringify(DEFAULT_OZON_CITY_MAP, null, 2))
                    toast.success(
                      `Loaded ${Object.keys(DEFAULT_OZON_CITY_MAP).length} Ozon city keys (Latin + Arabic split)`,
                    )
                  }}
                >
                  Reload Ozon city map
                </Button>
              </div>
              <textarea
                id="cityMap"
                value={cityMapJson}
                onChange={(e) => setCityMapJson(e.target.value)}
                rows={8}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 font-mono text-sm"
                spellCheck={false}
              />
              <p className="text-xs text-neutral-500">
                Built from Ozon cities API (
                {Object.keys(DEFAULT_OZON_CITY_MAP).length} keys). Bilingual
                names are split — e.g. <code>Arba Aounate</code> and{" "}
                <code>أربعاء العونات</code> separately. Saving the default map
                keeps it in-app only (not written as Convex object keys).
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button onClick={() => void saveOzon()} disabled={saving || !tenantId}>
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Save Ozon'
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => void testOzon()}
                disabled={testing || !tenantId}
              >
                {testing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Testing…
                  </>
                ) : (
                  'Test connection'
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
