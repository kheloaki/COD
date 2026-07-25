'use client'

import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import Link from 'next/link'
import { getTenantSelection } from '@/lib/tenant-client'
import { useCurrency } from '@/hooks/use-currency'

type Product = {
  id: string
  title: string
  slug: string
  stockQty: number
  priceInt: number
}

export function WarehouseView() {
  const { formatCurrency } = useCurrency()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [minStock, setMinStock] = useState('10')

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const q = sel.mode === 'one' ? `?tenantId=${encodeURIComponent(sel.tenantId)}` : ''
      const res = await fetch(`/api/admin/products${q}`)
      const data = await res.json()
      setProducts(data.products || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
    const onTenant = () => fetchProducts()
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [])

  const min = Number(minStock || '0')
  const lowStock = useMemo(
    () => products.filter((p) => p.stockQty <= min).sort((a, b) => a.stockQty - b.stockQty),
    [products, min]
  )

  return (
    <div className="grid gap-6">
      <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
        <CardHeader className="px-8 pt-8">
          <CardTitle className="text-2xl font-bold text-slate-800">Low stock</CardTitle>
          <CardDescription className="text-neutral-400 font-medium">Products at or below your threshold.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-8 pb-8">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-40 space-y-2">
              <Label className="text-sm font-bold text-neutral-500">Threshold</Label>
              <Input value={minStock} onChange={(e) => setMinStock(e.target.value)} type="number" min={0} className="rounded-xl border-neutral-200" />
            </div>
            <Button variant="outline" onClick={fetchProducts} disabled={loading} className="rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700">
              Refresh
            </Button>
            <div className="ml-auto text-sm font-medium text-neutral-500">
              {loading ? 'Loading…' : `${lowStock.length} items`}
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow className="border-b border-neutral-100 hover:bg-transparent">
                <TableHead className="text-base font-bold text-neutral-400 py-4">Product</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Stock</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Price</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lowStock.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-neutral-500 font-medium">
                    No low-stock products.
                  </TableCell>
                </TableRow>
              ) : (
                lowStock.map((p) => (
                  <TableRow key={p.id} className="hover:bg-neutral-50/50 border-b border-neutral-50">
                    <TableCell className="font-bold text-slate-800 py-4">{p.title}</TableCell>
                    <TableCell className="text-slate-700 py-4">{p.stockQty}</TableCell>
                    <TableCell className="font-bold text-slate-800 py-4">{formatCurrency(p.priceInt)}</TableCell>
                    <TableCell className="text-right py-4">
                      <Link href="/admin/products">
                        <Button variant="outline" size="sm" className="rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700">
                          Edit
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}


