'use client'

import { ArrowUp } from 'lucide-react'
import Link from 'next/link'

interface KPICardProps {
  title: string
  value: string
  change: string
  icon: React.ReactNode
  iconColor: string
  bgColor: string
}

export function KPICard({ title, value, change, icon, iconColor, bgColor }: KPICardProps) {
  return (
    <div className="bg-white rounded-[2rem] border border-neutral-100 shadow-sm p-5 relative">
      <div className={`absolute top-5 right-5 ${bgColor} ${iconColor} p-2 rounded-lg`}>
        {icon}
      </div>
      <div className="pr-12">
        <h3 className="text-sm font-medium text-gray-600 mb-2">{title}</h3>
        <div className="flex items-baseline gap-2 mb-3">
          <span className="text-3xl font-bold text-gray-900">{value}</span>
          <div className="flex items-center text-green-600 text-sm font-semibold">
            <ArrowUp className="h-4 w-4 mr-1" />
            {change}
          </div>
        </div>
        <Link href="#" className="text-sm text-[#D97706] hover:underline">
          View Report
        </Link>
      </div>
    </div>
  )
}

