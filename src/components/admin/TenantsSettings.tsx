'use client'

import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type Tenant = {
  id: string
  slug: string
  name: string
  currency: string
  primaryDomain: string | null
  pixels: any
  domains?: Array<{ domain: string; isPrimary: boolean; verifiedAt: string | null }>
}

export function TenantsSettings() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenantId, setSelectedTenantId] = useState<string>('')
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  const [primaryDomain, setPrimaryDomain] = useState<string>('')
  const [facebookPixelId, setFacebookPixelId] = useState<string>('')
  const [googleTagId, setGoogleTagId] = useState<string>('')
  const [tiktokPixelId, setTiktokPixelId] = useState<string>('')
  const [newDomain, setNewDomain] = useState<string>('')

  useEffect(() => {
    fetch('/api/admin/tenants')
      .then((r) => r.json())
      .then((d) => {
        setTenants(d.tenants ?? [])
        setSelectedTenantId(d.tenants?.[0]?.id ?? '')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedTenantId) return
    fetch(`/api/admin/tenants/${selectedTenantId}`)
      .then((r) => r.json())
      .then((d) => {
        setTenant(d.tenant)
        setPrimaryDomain(d.tenant?.primaryDomain ?? '')
        setFacebookPixelId(d.tenant?.pixels?.facebookPixelId ?? '')
        setGoogleTagId(d.tenant?.pixels?.googleTagId ?? '')
        setTiktokPixelId(d.tenant?.pixels?.tiktokPixelId ?? '')
      })
  }, [selectedTenantId])

  const domains = tenant?.domains ?? []
  const primary = useMemo(() => domains.find((x) => x.isPrimary)?.domain ?? '', [domains])

  const save = async () => {
    if (!selectedTenantId) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/tenants/${selectedTenantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primaryDomain: primaryDomain || null,
          pixels: {
            facebookPixelId: facebookPixelId || undefined,
            googleTagId: googleTagId || undefined,
            tiktokPixelId: tiktokPixelId || undefined,
          },
        }),
      })
      const d = await res.json()
      setTenant(d.tenant)
    } finally {
      setSaving(false)
    }
  }

  const addDomain = async () => {
    if (!selectedTenantId || !newDomain) return
    await fetch(`/api/admin/tenants/${selectedTenantId}/domains`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain: newDomain, isPrimary: false }),
    })
    setNewDomain('')
    const d = await fetch(`/api/admin/tenants/${selectedTenantId}`).then((r) => r.json())
    setTenant(d.tenant)
  }

  const removeDomain = async (domain: string) => {
    if (!selectedTenantId) return
    await fetch(`/api/admin/tenants/${selectedTenantId}/domains?domain=${encodeURIComponent(domain)}`, {
      method: 'DELETE',
    })
    const d = await fetch(`/api/admin/tenants/${selectedTenantId}`).then((r) => r.json())
    setTenant(d.tenant)
  }

  if (loading) return <div className="text-center py-8 text-neutral-500 font-medium">Loading...</div>

  return (
    <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
      <CardHeader className="px-8 pt-8">
        <CardTitle className="text-2xl font-bold text-slate-800">Tenant configuration</CardTitle>
        <CardDescription className="text-neutral-400 font-medium">Domains and tracking pixels.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 px-8 pb-8">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Tenant</Label>
            <Select value={selectedTenantId} onValueChange={setSelectedTenantId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a tenant" />
              </SelectTrigger>
              <SelectContent>
                {tenants.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Primary domain</Label>
              <Input value={primaryDomain} onChange={(e) => setPrimaryDomain(e.target.value)} placeholder="shop.celia-mode.com" />
              <p className="text-xs text-muted-foreground">
                This is used for public site routing + canonical domain. Current primary: {primary || 'none'}
              </p>
            </div>

            <div className="space-y-2">
              <Label>Domains</Label>
              <div className="flex gap-2">
                <Input value={newDomain} onChange={(e) => setNewDomain(e.target.value)} placeholder="add-domain.com" />
                <Button type="button" variant="outline" onClick={addDomain} disabled={!newDomain}>
                  Add
                </Button>
              </div>
              <div className="space-y-2">
                {domains.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No domains yet.</div>
                ) : (
                  domains.map((d) => (
                    <div key={d.domain} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{d.domain}</span>
                        {d.isPrimary ? (
                          <span className="rounded bg-muted px-2 py-0.5 text-xs">Primary</span>
                        ) : null}
                      </div>
                      <Button variant="ghost" onClick={() => removeDomain(d.domain)}>
                        Remove
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Facebook Pixel ID</Label>
              <Input value={facebookPixelId} onChange={(e) => setFacebookPixelId(e.target.value)} placeholder="1234567890" />
            </div>
            <div className="space-y-2">
              <Label>Google Tag ID</Label>
              <Input value={googleTagId} onChange={(e) => setGoogleTagId(e.target.value)} placeholder="G-XXXXXXXXXX" />
            </div>
            <div className="space-y-2">
              <Label>TikTok Pixel ID</Label>
              <Input value={tiktokPixelId} onChange={(e) => setTiktokPixelId(e.target.value)} placeholder="CXXXXXXXXXXXX" />
            </div>

            <div className="pt-2">
              <Button onClick={save} disabled={saving}>
                {saving ? 'Saving...' : 'Save settings'}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}


