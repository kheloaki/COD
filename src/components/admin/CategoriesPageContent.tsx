'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { getTenantSelection } from '@/lib/tenant-client'
import { Plus, Pencil, Trash2, FolderTree } from 'lucide-react'
import type { ProductCategorySummary } from '@/lib/product-categories'

type CategoryForm = {
  name: string
  slug: string
  description: string
  position: number
}

const emptyForm: CategoryForm = {
  name: '',
  slug: '',
  description: '',
  position: 0,
}

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function CategoriesPageContent() {
  const [categories, setCategories] = useState<ProductCategorySummary[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<CategoryForm>(emptyForm)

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
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  const openEdit = (category: ProductCategorySummary) => {
    setEditingId(category.id)
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description || '',
      position: category.position,
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const sel = getTenantSelection()
      const tenantId = sel.mode === 'one' ? sel.tenantId : undefined
      const body = editingId
        ? { id: editingId, ...form }
        : { ...form, ...(tenantId ? { tenantId } : {}) }

      const res = await fetch('/api/admin/categories', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        alert(data.error || 'Failed to save category')
        return
      }

      setDialogOpen(false)
      await fetchCategories()
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete category « ${name} »? Products will be uncategorized.`)) return
    const res = await fetch(`/api/admin/categories?id=${id}`, { method: 'DELETE' })
    if (res.ok) {
      await fetchCategories()
    } else {
      alert('Failed to delete category')
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Categories</h1>
          <p className="text-lg text-neutral-400 mt-2 font-medium">
            Organize products into storefront collections.
          </p>
        </div>
        <Button className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          New category
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderTree className="h-5 w-5" />
            Store categories
          </CardTitle>
          <CardDescription>
            Each product can belong to one category. Category pages are available at{' '}
            <code className="text-xs bg-neutral-100 px-1 py-0.5 rounded">/collections/[slug]</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground py-8 text-center">Loading…</p>
          ) : categories.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground mb-4">No categories yet.</p>
              <Button variant="outline" onClick={openCreate}>
                Create your first category
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-3 pr-4 font-medium">Name</th>
                    <th className="py-3 pr-4 font-medium">Slug</th>
                    <th className="py-3 pr-4 font-medium">Products</th>
                    <th className="py-3 pr-4 font-medium">Order</th>
                    <th className="py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id} className="border-b last:border-0">
                      <td className="py-3 pr-4 font-medium text-slate-800">{category.name}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-neutral-500">{category.slug}</td>
                      <td className="py-3 pr-4">{category._count?.products ?? 0}</td>
                      <td className="py-3 pr-4">{category.position}</td>
                      <td className="py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(category)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(category.id, category.name)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <span className="hidden" />
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit category' : 'New category'}</DialogTitle>
            <DialogDescription>
              Categories appear on the storefront as collection pages.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="cat-name">Name</Label>
              <Input
                id="cat-name"
                value={form.name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value,
                    slug: form.slug || slugify(e.target.value),
                  })
                }
                placeholder="Graines de fleurs"
              />
            </div>
            <div>
              <Label htmlFor="cat-slug">Slug</Label>
              <Input
                id="cat-slug"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })}
                placeholder="graines-fleurs"
              />
            </div>
            <div>
              <Label htmlFor="cat-desc">Description</Label>
              <textarea
                id="cat-desc"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="cat-position">Display order</Label>
              <Input
                id="cat-position"
                type="number"
                min={0}
                value={form.position}
                onChange={(e) => setForm({ ...form, position: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving || !form.name || !form.slug}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
