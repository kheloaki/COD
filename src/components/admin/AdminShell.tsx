'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import { useEffect, useMemo, useState } from 'react'
import { getTenantSelection, setTenantSelection } from '@/lib/tenant-client'
import { CallCenterHeaderStats } from '@/components/admin/CallCenterHeaderStats'
import { toast } from 'sonner'

import {
  LayoutGrid,
  ShoppingBag,
  Package,
  Users,
  Warehouse,
  Settings,
  UserPlus,
  Bell,
  Store,
  Menu,
  X,
  Truck,
  Phone,
  ChevronRight,
  FolderTree,
  LogOut,
  Plug,
} from 'lucide-react'

type NavItem = {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
  departmentOnly?: 'DELIVERY' | 'CALL_CENTER'
}

type NavGroup = {
  label: string
  icon: React.ComponentType<{ className?: string }>
  defaultOpen?: boolean
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    label: 'Operations',
    icon: LayoutGrid,
    defaultOpen: true,
    items: [
      { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutGrid },
      { label: 'Orders', href: '/admin/orders', icon: ShoppingBag },
      { label: 'Delivery', href: '/admin/delivery', icon: Truck, departmentOnly: 'DELIVERY' },
      { label: 'Call Center', href: '/admin/call-center', icon: Phone, departmentOnly: 'CALL_CENTER' },
    ],
  },
  {
    label: 'Catalog',
    icon: Package,
    defaultOpen: true,
    items: [
      { label: 'Products', href: '/admin/products', icon: Package },
      { label: 'Categories', href: '/admin/categories', icon: FolderTree },
      { label: 'Stock', href: '/admin/stock', icon: Warehouse },
    ],
  },
  {
    label: 'People',
    icon: Users,
    items: [
      { label: 'Customers', href: '/admin/customers', icon: Users },
      { label: 'Staff', href: '/admin/staff', icon: UserPlus },
      { label: 'Collabs', href: '/admin/users', icon: Users },
    ],
  },
  {
    label: 'System',
    icon: Settings,
    items: [
      { label: 'Tenants', href: '/admin/tenants', icon: Store },
      { label: 'Integrations', href: '/admin/integrations', icon: Plug },
      { label: 'Settings', href: '/admin/settings', icon: Settings },
    ],
  },
]

type Tenant = { id: string; name: string; slug: string; primaryDomain?: string | null }

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isCallCenter = pathname?.startsWith('/admin/call-center')
  const { signOut } = useAuthActions()
  const meQuery = useQuery(api.users.me)
  const bootstrapSuperAdmin = useMutation(api.users.bootstrapSuperAdmin)
  const tenantsQuery = useQuery(api.tenants.list)
  const me = useMemo(() => {
    if (meQuery === undefined) return null
    if (!meQuery) return null
    return {
      role: meQuery.role ?? '',
      tenantId: meQuery.tenantId ?? null,
      department: meQuery.department ?? null,
    }
  }, [meQuery])

  const tenants: Tenant[] = useMemo(
    () =>
      (tenantsQuery ?? []).map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        primaryDomain: null,
      })),
    [tenantsQuery],
  )
  const shellLoading = meQuery === undefined || tenantsQuery === undefined
  const [tenantValue, setTenantValue] = useState<string>('all')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [bootstrapping, setBootstrapping] = useState(false)
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)
  const [navCounts, setNavCounts] = useState<{ orders: number; customers: number }>({
    orders: 0,
    customers: 0,
  })

  const canSwitchTenant = me?.role === 'SUPER_ADMIN'
  const needsRole = !shellLoading && meQuery != null && me != null && !me.role

  const restoreAdminAccess = async (opts?: { silent?: boolean }) => {
    setBootstrapping(true)
    setBootstrapError(null)
    try {
      const data = await bootstrapSuperAdmin({})
      if (!opts?.silent && !data.alreadyHadRole) {
        toast.success(data.recovered ? 'Admin access recovered' : 'You are now SUPER_ADMIN')
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Bootstrap failed'
      setBootstrapError(message)
      if (!opts?.silent) toast.error(message)
    } finally {
      setBootstrapping(false)
    }
  }

  // Auto-restore when auth lands on a user doc with no CRM role (no click needed).
  useEffect(() => {
    if (!needsRole || bootstrapping || bootstrapError) return
    void restoreAdminAccess({ silent: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when needsRole becomes true
  }, [needsRole])

  useEffect(() => {
    const loadCounts = () => {
      const sel = getTenantSelection()
      const params = new URLSearchParams()
      if (sel.mode === 'one') params.set('tenantId', sel.tenantId)
      fetch(`/api/admin/dashboard/nav-counts?${params}`)
        .then((r) => r.json())
        .then((data) => {
          setNavCounts({
            orders: data.orders ?? 0,
            customers: data.customers ?? 0,
          })
        })
        .catch(() => setNavCounts({ orders: 0, customers: 0 }))
    }
    if (shellLoading || needsRole) return
    loadCounts()
    const onTenant = () => loadCounts()
    window.addEventListener('cg-tenant-changed', onTenant)
    return () => window.removeEventListener('cg-tenant-changed', onTenant)
  }, [shellLoading, needsRole, tenantValue])

  const navGroupsWithBadges = useMemo(() => {
    return navGroups.map((group) => ({
      ...group,
      items: group.items.map((item) => {
        if (item.href === '/admin/orders') {
          return { ...item, badge: navCounts.orders || undefined }
        }
        if (item.href === '/admin/customers') {
          return { ...item, badge: navCounts.customers || undefined }
        }
        return item
      }),
    }))
  }, [navCounts])


  useEffect(() => {
    if (shellLoading) return
    const sel = getTenantSelection()
    if (sel.mode === 'one') setTenantValue(sel.tenantId)
    else setTenantValue('all')
  }, [shellLoading])

  const tenantDisplay = useMemo(() => {
    if (!me) return 'Loading...'
    if (!canSwitchTenant) {
      const t = tenants.find((x) => x.id === me.tenantId)
      return t?.name ?? 'Unassigned'
    }
    if (tenantValue === 'all') return 'All tenants'
    const t = tenants.find((x) => x.id === tenantValue)
    return t?.name ?? 'Selected tenant'
  }, [me, canSwitchTenant, tenantValue, tenants])

  const currentTenantForVisit = useMemo(() => {
    if (!tenants.length) return null
    if (canSwitchTenant) {
      if (tenantValue === 'all') return null
      return tenants.find((t) => t.id === tenantValue) ?? null
    }
    if (!me?.tenantId) return null
    return tenants.find((t) => t.id === me.tenantId) ?? null
  }, [canSwitchTenant, tenantValue, tenants, me])

  const callCenterHeaderContent = (
    <div className="flex w-full min-w-0 flex-nowrap items-center gap-2 md:gap-3">
      {/* Tenant */}
      <div className="relative w-[200px] max-w-[220px] shrink-0 group">
        {canSwitchTenant ? (
          <Select
            value={tenantValue}
            onValueChange={(val) => {
              setTenantValue(val)
              if (val === 'all') {
                setTenantSelection({ mode: 'all' })
              } else {
                setTenantSelection({ mode: 'one', tenantId: val })
              }
              window.dispatchEvent(new Event('cg-tenant-changed'))
            }}
          >
            <SelectTrigger className="inline-flex min-w-[180px] max-w-xs items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs hover:bg-neutral-100 transition-all">
              <div className="flex items-center gap-2 text-neutral-600">
                <Store className="h-4 w-4 text-amber-600" />
                {shellLoading ? (
                  <div className="h-3.5 w-28 rounded bg-neutral-200 animate-pulse" />
                ) : (
                  <span className="truncate font-medium text-neutral-900">{tenantDisplay}</span>
                )}
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tenants</SelectItem>
              {tenants.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <button className="w-full flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs hover:bg-neutral-100 transition-all">
            <div className="flex items-center gap-2 text-neutral-600">
              <Store className="h-4 w-4 text-amber-600" />
              {shellLoading ? (
                <div className="h-3.5 w-28 rounded bg-neutral-200 animate-pulse" />
              ) : (
                <span className="truncate font-medium text-neutral-900">{tenantDisplay}</span>
              )}
            </div>
          </button>
        )}
      </div>

      {/* KPIs fill space up to bell / avatar */}
      <div className="min-w-0 flex-1 self-stretch">
        <CallCenterHeaderStats />
      </div>
    </div>
  )

  const defaultHeaderContent = (
    <div className="flex items-center gap-3">
      <div className="relative flex-1 group">
        {canSwitchTenant ? (
          <Select
            value={tenantValue}
            onValueChange={(val) => {
              setTenantValue(val)
              if (val === 'all') {
                setTenantSelection({ mode: 'all' })
              } else {
                setTenantSelection({ mode: 'one', tenantId: val })
              }
              window.dispatchEvent(new Event('cg-tenant-changed'))
            }}
          >
            <SelectTrigger className="w-full flex items-center justify-between bg-neutral-50 border border-neutral-200 rounded-xl py-2.5 px-4 text-sm hover:bg-neutral-100 transition-all">
              <div className="flex items-center gap-3 text-neutral-600">
                <Store className="w-4 h-4 text-amber-600" />
                {shellLoading ? (
                  <div className="h-3.5 w-40 rounded bg-neutral-200 animate-pulse" />
                ) : (
                  <span className="font-medium text-neutral-900">{tenantDisplay}</span>
                )}
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tenants</SelectItem>
              {tenants.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <button className="w-full flex items-center justify-between bg-neutral-50 border border-neutral-200 rounded-xl py-2.5 px-4 text-sm hover:bg-neutral-100 transition-all">
            <div className="flex items-center gap-3 text-neutral-600">
              <Store className="w-4 h-4 text-amber-600" />
              {shellLoading ? (
                <div className="h-3.5 w-40 rounded bg-neutral-200 animate-pulse" />
              ) : (
                <span className="font-medium text-neutral-900">{tenantDisplay}</span>
              )}
            </div>
          </button>
        )}
      </div>
      {currentTenantForVisit && (
        <Link
          href={`/s/${currentTenantForVisit.slug}`}
          target="_blank"
          className="inline-flex items-center justify-center rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 hover:shadow-md transition-all whitespace-nowrap"
        >
          Visit store
        </Link>
      )}
      {shellLoading && !currentTenantForVisit && (
        <div className="inline-flex items-center justify-center rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm animate-pulse whitespace-nowrap">
          <span className="w-24 h-3.5 rounded bg-amber-300/60 animate-pulse" />
        </div>
      )}
    </div>
  )

  const canAccessByDepartment = (departmentOnly?: NavItem['departmentOnly']) => {
    if (!departmentOnly) return true
    if (me?.role === 'SUPER_ADMIN' || me?.role === 'BRAND_ADMIN') return true
    return me?.department === departmentOnly
  }

  const visibleNavGroups = useMemo(() => {
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessByDepartment(item.departmentOnly)),
      }))
      .filter((group) => group.items.length > 0)
  }, [me])

  useEffect(() => {
    setOpenGroups((prev) => {
      let changed = false
      const next = { ...prev }
      for (const group of visibleNavGroups) {
        if (next[group.label] === undefined) {
          next[group.label] = group.defaultOpen ?? true
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [visibleNavGroups])

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      {/* Sidebar */}
      <aside
        className={cn(
          'flex flex-col h-screen bg-neutral-50 border-r border-neutral-100 overflow-y-auto hidden lg:flex transition-[width] duration-200 ease-linear',
          sidebarCollapsed ? 'w-20' : 'w-64',
        )}
      >
        {/* Logo */}
        <div className={cn('flex items-center gap-3 px-6 py-8', sidebarCollapsed && 'px-4')}>
          <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center shrink-0">
            <span className="text-xs font-extrabold tracking-tight text-white">COD</span>
          </div>
          {!sidebarCollapsed && <span className="text-xl font-bold text-slate-800">COD CRM</span>}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className={cn(
              'ml-auto p-2 rounded-lg text-neutral-500 hover:text-neutral-700 hover:bg-neutral-100 transition-colors',
            )}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronRight className={cn('w-5 h-5 transition-transform', sidebarCollapsed && 'rotate-180')} />
          </button>
        </div>

        <div className={cn('px-4 flex-1', sidebarCollapsed && 'px-2')}>
          <nav className="space-y-2">
            {shellLoading ? (
              navGroupsWithBadges.map((group) => (
                <div key={group.label} className="rounded-xl border border-transparent">
                  <div
                    className={cn(
                      'w-full flex items-center gap-3 py-2.5 rounded-xl transition-all duration-200 group',
                      sidebarCollapsed ? 'justify-center px-3 gap-0' : 'px-4',
                    )}
                  >
                    <div className="w-5 h-5 rounded bg-neutral-200 animate-pulse" />
                    {!sidebarCollapsed && <div className="h-3.5 w-28 rounded bg-neutral-200 animate-pulse" />}
                    {!sidebarCollapsed && (
                      <div className="ml-auto w-4 h-4 rounded bg-neutral-200 animate-pulse" />
                    )}
                  </div>

                  {group.defaultOpen !== false && !sidebarCollapsed && (
                    <div className="mt-1 ml-4 border-l border-neutral-200 pl-3 space-y-1">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg">
                          <div className="w-4 h-4 rounded bg-neutral-200 animate-pulse" />
                          <div className="h-3.5 w-24 rounded bg-neutral-200 animate-pulse" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            ) : (
              visibleNavGroups.map((group) => {
                const groupIsOpen = openGroups[group.label] ?? true
                const groupHasActive = group.items.some(
                  (item) => pathname === item.href || pathname.startsWith(item.href + '/')
                )

                if (sidebarCollapsed) {
                  // In icons-only mode we skip the group header rows and show only leaf item icons.
                  return (
                    <div key={group.label} className="rounded-xl border border-transparent">
                      <div className="mt-1 space-y-1 flex flex-col items-center">
                        {group.items.map((item) => {
                          const active =
                            pathname === item.href || pathname.startsWith(item.href + '/')
                          const Icon = item.icon
                          return (
                            <Link key={item.href} href={item.href}>
                              <button
                                className={cn(
                                  'w-full flex items-center gap-2.5 py-2 rounded-lg transition-all duration-200 relative',
                                  'justify-center px-2',
                                  active
                                    ? 'bg-white text-slate-900 shadow-sm border border-neutral-200'
                                    : 'text-neutral-500 hover:bg-neutral-100 hover:text-slate-900'
                                )}
                              >
                                <Icon
                                  className={cn(
                                    'w-4 h-4',
                                    active ? 'text-amber-600' : 'text-neutral-400'
                                  )}
                                />
                              </button>
                            </Link>
                          )
                        })}
                      </div>
                    </div>
                  )
                }

                return (
                  <div key={group.label} className="rounded-xl border border-transparent">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenGroups((prev) => ({ ...prev, [group.label]: !groupIsOpen }))
                      }
                      className={cn(
                        'w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 group',
                        groupHasActive
                          ? 'bg-white text-slate-900 shadow-sm border border-neutral-200'
                          : 'text-neutral-600 hover:bg-neutral-100 hover:text-slate-900'
                      )}
                    >
                      <span className="font-semibold text-sm flex-1 text-left">{group.label}</span>
                      <ChevronRight
                        className={cn(
                          'w-4 h-4 text-neutral-400 transition-transform duration-200',
                          groupIsOpen && 'rotate-90'
                        )}
                      />
                    </button>

                    {groupIsOpen && (
                      <div className="mt-1 ml-4 border-l border-neutral-200 pl-3 space-y-1">
                        {group.items.map((item) => {
                          const active =
                            pathname === item.href || pathname.startsWith(item.href + '/')
                          const Icon = item.icon
                          return (
                            <Link key={item.href} href={item.href}>
                              <button
                                className={cn(
                                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all duration-200 relative',
                                  active
                                    ? 'bg-white text-slate-900 shadow-sm border border-neutral-200'
                                    : 'text-neutral-500 hover:bg-neutral-100 hover:text-slate-900'
                                )}
                              >
                                <Icon
                                  className={cn(
                                    'w-4 h-4',
                                    active ? 'text-amber-600' : 'text-neutral-400'
                                  )}
                                />
                                <span className="font-medium text-sm flex-1 text-left">{item.label}</span>
                                {item.badge && (
                                  <span className="text-[12px] font-bold text-slate-500">{item.badge}</span>
                                )}
                              </button>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </nav>
        </div>
      </aside>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-neutral-50 border-r border-neutral-100 transform transition-transform duration-300 ease-in-out lg:hidden",
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between px-6 py-8 border-b border-neutral-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center shrink-0">
                <span className="text-xs font-extrabold tracking-tight text-white">COD</span>
              </div>
              <span className="text-xl font-bold text-slate-800">COD CRM</span>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 rounded-lg text-gray-600 hover:bg-neutral-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-6">
            <nav className="space-y-2">
              {shellLoading ? (
                navGroupsWithBadges.map((group) => (
                  <div key={group.label}>
                    <div className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200">
                      <div className="w-5 h-5 rounded bg-neutral-200 animate-pulse" />
                      <div className="h-3.5 w-28 rounded bg-neutral-200 animate-pulse" />
                      <div className="ml-auto w-4 h-4 rounded bg-neutral-200 animate-pulse" />
                    </div>
                    {group.defaultOpen !== false && (
                      <div className="mt-1 ml-4 border-l border-neutral-200 pl-3 space-y-1">
                        {[0, 1, 2].map((i) => (
                          <div
                            key={i}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg"
                          >
                            <div className="w-4 h-4 rounded bg-neutral-200 animate-pulse" />
                            <div className="h-3.5 w-24 rounded bg-neutral-200 animate-pulse" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                visibleNavGroups.map((group) => {
                  const groupIsOpen = openGroups[group.label] ?? true
                  const groupHasActive = group.items.some(
                    (item) =>
                      pathname === item.href || pathname.startsWith(item.href + '/')
                  )

                  return (
                    <div key={group.label}>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenGroups((prev) => ({
                            ...prev,
                            [group.label]: !groupIsOpen,
                          }))
                        }
                        className={cn(
                          'w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200',
                          groupHasActive
                            ? 'bg-white text-slate-900 shadow-sm border border-neutral-200'
                            : 'text-neutral-600 hover:bg-neutral-100 hover:text-slate-900'
                        )}
                      >
                        <span className="font-semibold text-sm flex-1 text-left">
                          {group.label}
                        </span>
                        <ChevronRight
                          className={cn(
                            'w-4 h-4 text-neutral-400 transition-transform duration-200',
                            groupIsOpen && 'rotate-90'
                          )}
                        />
                      </button>

                      {groupIsOpen && (
                        <div className="mt-1 ml-4 border-l border-neutral-200 pl-3 space-y-1">
                          {group.items.map((item) => {
                            const active =
                              pathname === item.href || pathname.startsWith(item.href + '/')
                            const Icon = item.icon
                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileMenuOpen(false)}
                              >
                                <button
                                  className={cn(
                                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all duration-200',
                                    active
                                      ? 'bg-white text-slate-900 shadow-sm border border-neutral-200'
                                      : 'text-neutral-500 hover:bg-neutral-100 hover:text-slate-900'
                                  )}
                                >
                                  <Icon
                                    className={cn(
                                      'w-4 h-4',
                                      active ? 'text-amber-600' : 'text-neutral-400'
                                    )}
                                  />
                                  <span className="font-medium text-sm flex-1 text-left">
                                    {item.label}
                                  </span>
                                  {item.badge && (
                                    <span className="text-[12px] font-bold text-slate-500">
                                      {item.badge}
                                    </span>
                                  )}
                                </button>
                              </Link>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </nav>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Topbar */}
        <header className="flex items-center justify-between px-8 py-6 bg-neutral-50 border-b border-neutral-100">
          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-neutral-100 mr-4"
          >
            <Menu className="h-6 w-6" />
          </button>

          <div
            className={
              isCallCenter ? 'min-w-0 flex-1 pr-2' : 'max-w-5xl flex-1'
            }
          >
            {isCallCenter ? callCenterHeaderContent : defaultHeaderContent}
          </div>

          <div className="flex items-center gap-6">
            <button className="relative p-2.5 text-neutral-400 hover:text-neutral-600 hover:bg-neutral-50 rounded-xl transition-all">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white shadow-sm" />
            </button>
            
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl gap-2"
                onClick={() => void signOut()}
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-10 py-10">
          <div
            className={
              isCallCenter
                ? 'w-full max-w-none space-y-10'
                : 'max-w-[1600px] mx-auto space-y-10'
            }
          >
            {needsRole && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-amber-950">
                    {bootstrapping ? 'Restoring admin access…' : 'No CRM role on this account'}
                  </p>
                  <p className="text-sm text-amber-900/80 mt-0.5">
                    {bootstrapError
                      ? bootstrapError
                      : 'Fixing a duplicate auth account automatically…'}
                  </p>
                </div>
                {bootstrapError && (
                  <Button
                    onClick={() => void restoreAdminAccess()}
                    disabled={bootstrapping}
                    className="rounded-xl bg-slate-900 hover:bg-slate-800"
                  >
                    {bootstrapping ? 'Restoring…' : 'Try again'}
                  </Button>
                )}
              </div>
            )}
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
