'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import Link from 'next/link'
import { useCurrency } from '@/hooks/use-currency'

const targetData = [
  { day: 'Mon', lastMonth: 7, thisMonth: 9 },
  { day: 'Tue', lastMonth: 6, thisMonth: 8 },
  { day: 'Wed', lastMonth: 7, thisMonth: 8 },
  { day: 'Thu', lastMonth: 5, thisMonth: 10 },
  { day: 'Fri', lastMonth: 8, thisMonth: 11 },
  { day: 'Sat', lastMonth: 8, thisMonth: 10 },
  { day: 'Sun', lastMonth: 13, thisMonth: 14 },
]

const revenueData = [
  { day: 'Mon', online: 10, offline: 8 },
  { day: 'Tue', online: 12, offline: 7 },
  { day: 'Wed', online: 4, offline: 16 },
  { day: 'Thu', online: 11, offline: 5 },
  { day: 'Fri', online: 8, offline: 7 },
  { day: 'Sat', online: 14, offline: 10 },
  { day: 'Sun', online: 12, offline: 8 },
]

const visitorsData = [
  { day: 'Mon', lastMonth: 150, thisMonth: 200 },
  { day: 'Tue', lastMonth: 180, thisMonth: 220 },
  { day: 'Wed', lastMonth: 200, thisMonth: 250 },
  { day: 'Thu', lastMonth: 250, thisMonth: 280 },
  { day: 'Fri', lastMonth: 220, thisMonth: 260 },
  { day: 'Sat', lastMonth: 240, thisMonth: 300 },
  { day: 'Sun', lastMonth: 200, thisMonth: 280 },
]

const satisfactionData = [
  { day: 'Mon', lastMonth: 100, thisMonth: 150 },
  { day: 'Tue', lastMonth: 120, thisMonth: 180 },
  { day: 'Wed', lastMonth: 140, thisMonth: 200 },
  { day: 'Thu', lastMonth: 160, thisMonth: 220 },
  { day: 'Fri', lastMonth: 150, thisMonth: 250 },
  { day: 'Sat', lastMonth: 180, thisMonth: 300 },
  { day: 'Sun', lastMonth: 170, thisMonth: 280 },
]

export function DashboardCharts() {
  const { formatCurrency } = useCurrency()
  
  return (
    <div className="space-y-6">
      {/* First Row of Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Target vs Achieved Target */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Target vs Achieved Target</CardTitle>
            <Link href="#" className="text-sm text-[#D97706] hover:underline">
              View Report
            </Link>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-amber-500 rounded"></div>
                <span className="text-sm text-gray-600">Last Month {formatCurrency(389500)}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded"></div>
                <span className="text-sm text-gray-600">This Month {formatCurrency(724800)}</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={targetData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="day" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip />
                <Bar dataKey="lastMonth" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="thisMonth" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Total Revenue */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Total Revenue</CardTitle>
            <Link href="#" className="text-sm text-[#D97706] hover:underline">
              View Report
            </Link>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-purple-500 rounded"></div>
                <span className="text-sm text-gray-600">Online Sales {formatCurrency(7241200000)}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-yellow-500 rounded"></div>
                <span className="text-sm text-gray-600">Offline Sales {formatCurrency(2334300000)}</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="day" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip />
                <Bar dataKey="online" fill="#a855f7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="offline" fill="#eab308" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Second Row of Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Visitor's Insights */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Visitor's Insights</CardTitle>
            <Link href="#" className="text-sm text-[#D97706] hover:underline">
              View Report
            </Link>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-purple-400 rounded-full"></div>
                <span className="text-sm text-gray-600">Last Month 4,635</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                <span className="text-sm text-gray-600">This Month 74,634</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={visitorsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="day" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip />
                <Line 
                  type="monotone" 
                  dataKey="lastMonth" 
                  stroke="#a78bfa" 
                  strokeWidth={2}
                  dot={false}
                />
                <Line 
                  type="monotone" 
                  dataKey="thisMonth" 
                  stroke="#2563eb" 
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Customer Satisfaction */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Customer Satisfaction</CardTitle>
            <Link href="#" className="text-sm text-[#D97706] hover:underline">
              View Report
            </Link>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-400 rounded-full"></div>
                <span className="text-sm text-gray-600">Last Month {formatCurrency(389500)}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                <span className="text-sm text-gray-600">This Month {formatCurrency(724800)}</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={satisfactionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="day" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip />
                <Line 
                  type="monotone" 
                  dataKey="lastMonth" 
                  stroke="#60a5fa" 
                  strokeWidth={2}
                  dot={false}
                />
                <Line 
                  type="monotone" 
                  dataKey="thisMonth" 
                  stroke="#f97316" 
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

