'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Calendar, Upload, MoreVertical } from 'lucide-react'
import { OrderKPICards } from './OrderKPICards'
import { OrdersTable } from './OrdersTable'
import { QuickOrderButton } from './QuickOrderDialog'

export function OrdersPageContent() {
  const router = useRouter()
  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Orders</h1>
          <p className="text-lg text-neutral-400 mt-2 font-medium">
            View and manage customer orders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            className="rounded-xl border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-slate-700 font-medium"
          >
            <Calendar className="h-4 w-4 mr-2" />
            All time
          </Button>
          <Button
            variant="outline"
            className="rounded-xl border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-slate-700 font-medium"
          >
            <Upload className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button
            variant="outline"
            className="rounded-xl border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-slate-700 font-medium"
            onClick={() => router.push('/admin/orders/new')}
          >
            <MoreVertical className="h-4 w-4 mr-2" />
            Full form
          </Button>
          <QuickOrderButton />
        </div>
      </div>

      <OrderKPICards />
      <OrdersTable />
    </div>
  )
}
