'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useCurrency } from '@/hooks/use-currency'
import { cn } from '@/lib/utils'

type OrderRow = {
  id: string
  status: string
  total: number
}

function KpiCell({
  label,
  value,
  emphasis,
}: {
  label: string
  value: string
  emphasis?: boolean
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col justify-center border-r border-slate-200/90 px-2 py-2 last:border-r-0 sm:px-3 md:px-4 md:py-2.5 lg:px-5',
        emphasis
          ? 'min-w-[6.5rem] flex-[1.25] basis-0 sm:min-w-[7.5rem]'
          : 'flex-1 basis-0',
        emphasis && 'bg-slate-100/90'
      )}
    >
      <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
        {label}
      </span>
      <span
        className={cn(
          'truncate tabular-nums tracking-tight text-slate-900',
          emphasis
            ? 'text-sm font-bold sm:text-base md:text-lg lg:text-xl'
            : 'text-xs font-semibold sm:text-sm md:text-base'
        )}
      >
        {value}
      </span>
    </div>
  )
}

export function CallCenterHeaderStats() {
  const { formatCurrency } = useCurrency()
  const [orders, setOrders] = useState<OrderRow[]>([])

  useEffect(() => {
    const params = new URLSearchParams({
      page: '1',
      limit: '100',
      department: 'call_center',
    })
    fetch(`/api/admin/orders?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .catch(() => setOrders([]))
  }, [])

  let delivered = 0
  let confirmed = 0
  let total = 0
  for (const o of orders) {
    total += o.total
    if (o.status === 'DELIVERED') delivered += o.total
    if (o.status === 'CONFIRMED' || o.status === 'SHIPPED') confirmed += o.total
  }

  return (
    <div className="flex h-full min-h-[44px] min-w-0 items-stretch gap-2 sm:min-h-[48px] sm:gap-3">
      <Link href="/admin/orders/new" className="flex shrink-0 items-center">
        <button
          type="button"
          className="inline-flex h-full min-h-[44px] items-center rounded-xl bg-[#1a56a8] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#154a90] sm:min-h-[48px] sm:px-5 sm:text-base"
        >
          Create Order
        </button>
      </Link>

      <div
        className="flex min-w-0 flex-1 flex-nowrap items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        role="group"
        aria-label="Call center totals"
      >
        <KpiCell label="Delivered" value={formatCurrency(delivered)} />
        <KpiCell label="Confirmed" value={formatCurrency(confirmed)} />
        <KpiCell label="Cross sell" value={formatCurrency(0)} />
        <KpiCell label="Down sell" value={formatCurrency(0)} />
        <KpiCell label="Up sell" value={formatCurrency(0)} />
        <KpiCell label="Total" value={formatCurrency(total)} emphasis />
      </div>
    </div>
  )
}
