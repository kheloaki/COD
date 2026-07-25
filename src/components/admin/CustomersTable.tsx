'use client'

import { useEffect, useState } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { getTenantSelection } from '@/lib/tenant-client'
import { ArrowUpDown, Search, Filter, MoreVertical, FileText, MessageCircle, Plus } from 'lucide-react'

interface Customer {
  id: string
  fullName: string
  phone: string
  city: string | null
  address1: string
  address2: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  orders?: Array<{
    id: string
    total: number
    status: string
  }>
  tenant: {
    name: string
    slug: string
  }
}

export function CustomersTable() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [allCustomers, setAllCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('all')
  const [selectedCustomers, setSelectedCustomers] = useState<Set<string>>(new Set())
  const [selectAll, setSelectAll] = useState(false)

  useEffect(() => {
    fetchCustomers()
    const onTenant = () => fetchCustomers()
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [activeTab])

  const fetchCustomers = async () => {
    setLoading(true)
    try {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.append('tenantId', sel.tenantId)
      
      const res = await fetch(`/api/admin/customers?${params}`)
      const data = await res.json()
      const fetched = data.customers || []
      
      setAllCustomers(fetched)
      
      // Client-side filtering
      let filtered = fetched
      if (activeTab === 'active') {
        filtered = fetched.filter((c: Customer) => 
          c.orders && c.orders.length > 0
        )
      } else if (activeTab === 'new') {
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
        filtered = fetched.filter((c: Customer) => {
          const created = new Date(c.createdAt)
          return created >= sevenDaysAgo
        })
      }
      
      setCustomers(filtered)
    } catch (error) {
      console.error('Failed to fetch customers:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${date.getDate()} ${months[date.getMonth()]}, ${date.getFullYear()}`
  }

  const formatCurrency = (amount: number) => {
    return `$${(amount / 100).toFixed(2)}`
  }

  const getTotalSpent = (customer: Customer) => {
    if (!customer.orders || customer.orders.length === 0) return '$0.00'
    const total = customer.orders.reduce((sum, order) => sum + order.total, 0)
    return formatCurrency(total)
  }

  const getOrderCount = (customer: Customer) => {
    return customer.orders?.length || 0
  }

  const toggleCustomerSelection = (customerId: string) => {
    setSelectedCustomers(prev => {
      const newSet = new Set(prev)
      if (newSet.has(customerId)) {
        newSet.delete(customerId)
      } else {
        newSet.add(customerId)
      }
      setSelectAll(newSet.size === customers.length && customers.length > 0)
      return newSet
    })
  }

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelectedCustomers(new Set())
    } else {
      setSelectedCustomers(new Set(customers.map(c => c.id)))
    }
    setSelectAll(!selectAll)
  }

  const statusCounts = {
    all: allCustomers.length,
    active: allCustomers.filter(c => c.orders && c.orders.length > 0).length,
    new: allCustomers.filter(c => {
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
      return new Date(c.createdAt) >= sevenDaysAgo
    }).length,
  }

  if (loading) {
    return <div className="text-center py-8 text-neutral-500 font-medium">Loading customers...</div>
  }

  return (
    <div className="bg-white rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex items-center justify-between px-8 pt-8 pb-4 border-b border-neutral-100">
          <TabsList className="bg-neutral-50 p-1 rounded-2xl border border-neutral-100 h-auto">
            <TabsTrigger value="all" className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl">
              All ({statusCounts.all})
            </TabsTrigger>
            <TabsTrigger value="active" className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl">
              Active ({statusCounts.active})
            </TabsTrigger>
            <TabsTrigger value="new" className="px-4 py-2 text-sm font-bold text-neutral-400 data-[state=active]:bg-white data-[state=active]:text-slate-800 data-[state=active]:shadow-sm rounded-xl">
              New ({statusCounts.new})
            </TabsTrigger>
            <Button variant="ghost" size="sm" className="ml-2 rounded-xl text-slate-700 hover:bg-neutral-100 font-semibold">
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </TabsList>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <Search className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <Filter className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <ArrowUpDown className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-neutral-500 hover:bg-neutral-50">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <TabsContent value={activeTab} className="mt-0 p-8">
          <div className="rounded-2xl border border-neutral-100 overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-transparent hover:bg-transparent border-b border-neutral-100">
                    <TableHead className="w-12 py-4">
                      <Checkbox checked={selectAll} onCheckedChange={toggleSelectAll} className="border-neutral-300" />
                    </TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Customer</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">
                      <div className="flex items-center gap-1">Date <ArrowUpDown className="h-4 w-4 text-neutral-400" /></div>
                    </TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Phone</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">City</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Orders</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Total Spent</TableHead>
                    <TableHead className="text-base font-bold text-neutral-400 py-4">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-neutral-500 font-medium">No customers found</TableCell>
                    </TableRow>
                  ) : (
                    customers.map((customer) => (
                      <TableRow key={customer.id} className="hover:bg-neutral-50/50 border-b border-neutral-50">
                        <TableCell className="py-4">
                          <Checkbox
                            checked={selectedCustomers.has(customer.id)}
                            onCheckedChange={() => toggleCustomerSelection(customer.id)}
                            className="border-neutral-300"
                          />
                        </TableCell>
                        <TableCell className="py-4"><div className="font-bold text-slate-800">{customer.fullName}</div></TableCell>
                        <TableCell className="text-slate-700 py-4">{formatDate(customer.createdAt)}</TableCell>
                        <TableCell className="text-slate-800 py-4">{customer.phone}</TableCell>
                        <TableCell className="text-neutral-500 py-4">{customer.city || 'N/A'}</TableCell>
                        <TableCell className="text-slate-800 py-4">{getOrderCount(customer)}</TableCell>
                        <TableCell className="font-bold text-slate-800 py-4">{getTotalSpent(customer)}</TableCell>
                        <TableCell className="py-4">
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-slate-600">
                              <FileText className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-xl text-slate-600">
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

