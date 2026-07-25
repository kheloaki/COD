'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Calendar, Upload, MoreVertical, Plus } from 'lucide-react'
import { ProductKPICards } from './ProductKPICards'
import { ProductsTable } from './ProductsTable'

export function ProductsPageContent() {
  const [dateRange, setDateRange] = useState('Jan 1 - Jan 30, 2024')

  return (
    <div className="space-y-10">
      {/* Header - dashboard style */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Products</h1>
          <p className="text-lg text-neutral-400 mt-2 font-medium">Manage your product catalog and inventory.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="rounded-xl border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-slate-700 font-medium">
            <Calendar className="h-4 w-4 mr-2" />
            {dateRange}
          </Button>
          <Button variant="outline" className="rounded-xl border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-slate-700 font-medium">
            <Upload className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button variant="outline" className="rounded-xl border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-slate-700 font-medium">
            <MoreVertical className="h-4 w-4 mr-2" />
            More actions
          </Button>
          <Button className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold shadow-sm" asChild>
            <Link href="/admin/products/new">
              <Plus className="h-4 w-4 mr-2" />
              Create product
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <ProductKPICards />

      {/* Products Table */}
      <ProductsTable />
    </div>
  )
}

