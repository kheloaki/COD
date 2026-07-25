'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Loader2, Pencil } from 'lucide-react'
import { toast } from 'sonner'

interface Tenant {
  id: string
  name: string
  slug: string
}

interface Warehouse {
  id: string
  name: string
  city: string
}

interface User {
  id: string
  userId: string
  clerkId: string
  role: 'SUPER_ADMIN' | 'BRAND_ADMIN' | 'AGENT'
  tenantId: string | null
  tenant: Tenant | null
  department: 'DELIVERY' | 'CALL_CENTER' | 'MARKETING' | null
  callCenterScope: 'FOLLOW_UP_ONLY' | 'CONFIRM_AND_FOLLOW_UP_ALL' | 'CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY' | null
  assignedWarehouseIds: string[]
  assignedAreas: string[]
  assignedProjects: string[]
  callCenterAgentProfile?: {
    couldProcess: boolean
    workStartDate: string | null
    profitConfirmed: number
    profitUpSell: number
    profitDownSell: number
    profitCrossSell: number
    profitDelivery: number
    monthlySalary: number
  } | null
  createdAt: string
  email: string | null
  firstName: string | null
  lastName: string | null
}

export function StaffPageContent() {
  const [users, setUsers] = useState<User[]>([])
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [open, setOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [formData, setFormData] = useState({
    email: '',
    firstName: '',
    lastName: '',
    role: 'AGENT' as 'SUPER_ADMIN' | 'BRAND_ADMIN' | 'AGENT',
    tenantId: '',
    department: '' as '' | 'DELIVERY' | 'CALL_CENTER' | 'MARKETING',
    callCenterScope: '' as '' | 'FOLLOW_UP_ONLY' | 'CONFIRM_AND_FOLLOW_UP_ALL' | 'CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY',
    assignedWarehouseIds: [] as string[],
    assignedAreas: '' as string,
    assignedProjectIds: [] as string[],
    // Call-center compensation (MAD)
    couldProcess: false,
    workStartDate: '',
    profitConfirmed: '',
    profitUpSell: '',
    profitDownSell: '',
    profitCrossSell: '',
    profitDelivery: '',
    monthlySalary: '',
  })

  useEffect(() => {
    fetchUsers()
    fetchTenants()
  }, [])

  useEffect(() => {
    const tenantId = formData.tenantId || (editingUser?.tenantId ?? '')
    if (tenantId && formData.role === 'AGENT' && formData.department === 'DELIVERY') {
      fetch(`/api/admin/warehouses?tenantId=${tenantId}`)
        .then((r) => r.json())
        .then((data) => setWarehouses(data.warehouses || []))
        .catch(() => setWarehouses([]))
    } else {
      setWarehouses([])
    }
  }, [formData.tenantId, formData.role, formData.department, editingUser?.tenantId])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/users')
      if (res.ok) {
        const data = await res.json()
        const raw = data.users || []
        setUsers(raw.map((u: any) => ({
          ...u,
          department: u.department ?? null,
          callCenterScope: u.callCenterScope ?? null,
          assignedWarehouseIds: Array.isArray(u.assignedWarehouseIds) ? u.assignedWarehouseIds : [],
          assignedAreas: Array.isArray(u.assignedAreas) ? u.assignedAreas : [],
          assignedProjects: Array.isArray(u.assignedProjects) ? u.assignedProjects : [],
        })))
      }
    } catch (error) {
      console.error('Failed to fetch users:', error)
      toast.error('Failed to fetch users')
    } finally {
      setLoading(false)
    }
  }

  const fetchTenants = async () => {
    try {
      const res = await fetch('/api/admin/tenants')
      if (res.ok) {
        const data = await res.json()
        setTenants(data.tenants || [])
      }
    } catch (error) {
      console.error('Failed to fetch tenants:', error)
    }
  }

  const handleEdit = (user: User) => {
    setEditingUser(user)
    setFormData({
      email: user.email || '',
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      role: user.role,
      tenantId: user.tenantId || '',
      department: (user.department || '') as '' | 'DELIVERY' | 'CALL_CENTER' | 'MARKETING',
      callCenterScope: (user.callCenterScope || '') as '' | 'FOLLOW_UP_ONLY' | 'CONFIRM_AND_FOLLOW_UP_ALL' | 'CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY',
      assignedWarehouseIds: user.assignedWarehouseIds || [],
      assignedAreas: (user.assignedAreas || []).join(', '),
      assignedProjectIds: user.assignedProjects || [],
      couldProcess: user.callCenterAgentProfile?.couldProcess ?? false,
      workStartDate: user.callCenterAgentProfile?.workStartDate
        ? new Date(user.callCenterAgentProfile.workStartDate).toISOString().slice(0, 10)
        : '',
      profitConfirmed: String(user.callCenterAgentProfile?.profitConfirmed ?? ''),
      profitUpSell: String(user.callCenterAgentProfile?.profitUpSell ?? ''),
      profitDownSell: String(user.callCenterAgentProfile?.profitDownSell ?? ''),
      profitCrossSell: String(user.callCenterAgentProfile?.profitCrossSell ?? ''),
      profitDelivery: String(user.callCenterAgentProfile?.profitDelivery ?? ''),
      monthlySalary: String(user.callCenterAgentProfile?.monthlySalary ?? ''),
    })
    setOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (editingUser) {
      handleUpdate()
    } else {
      handleCreate()
    }
  }

  const handleCreate = async () => {
    setCreating(true)
    try {
      toast.error('New staff must sign up first. Then edit their role here.')
      setOpen(false)
    } finally {
      setCreating(false)
    }
  }

  const handleUpdate = async () => {
    if (!editingUser) return
    
    setUpdating(true)

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editingUser.userId || editingUser.id,
          clerkId: editingUser.userId || editingUser.id,
          email: formData.email,
          firstName: formData.firstName,
          lastName: formData.lastName,
          role: formData.role,
          tenantId: formData.role === 'SUPER_ADMIN' ? null : formData.tenantId || null,
          department: formData.role === 'AGENT' && formData.department ? formData.department : null,
          callCenterScope: formData.department === 'CALL_CENTER' && formData.callCenterScope ? formData.callCenterScope : null,
          assignedWarehouseIds: formData.department === 'DELIVERY' ? formData.assignedWarehouseIds : [],
          assignedAreas: formData.department === 'DELIVERY' && formData.assignedAreas
            ? formData.assignedAreas.split(',').map((s) => s.trim()).filter(Boolean)
            : [],
          assignedProjects: formData.department === 'DELIVERY' ? formData.assignedProjectIds : [],
          couldProcess: formData.department === 'CALL_CENTER' ? formData.couldProcess : undefined,
          workStartDate:
            formData.department === 'CALL_CENTER' && formData.workStartDate
              ? `${formData.workStartDate}T00:00:00.000Z`
              : undefined,
          profitConfirmed:
            formData.department === 'CALL_CENTER'
              ? parseInt(formData.profitConfirmed || '0', 10)
              : undefined,
          profitUpSell:
            formData.department === 'CALL_CENTER'
              ? parseInt(formData.profitUpSell || '0', 10)
              : undefined,
          profitDownSell:
            formData.department === 'CALL_CENTER'
              ? parseInt(formData.profitDownSell || '0', 10)
              : undefined,
          profitCrossSell:
            formData.department === 'CALL_CENTER'
              ? parseInt(formData.profitCrossSell || '0', 10)
              : undefined,
          profitDelivery:
            formData.department === 'CALL_CENTER'
              ? parseInt(formData.profitDelivery || '0', 10)
              : undefined,
          monthlySalary:
            formData.department === 'CALL_CENTER'
              ? parseInt(formData.monthlySalary || '0', 10)
              : undefined,
        }),
      })

      const data = await res.json()

      if (res.ok) {
        toast.success('User updated successfully')
        setOpen(false)
        resetForm()
        fetchUsers()
      } else {
        toast.error(data.error || 'Failed to update user')
      }
    } catch (error) {
      console.error('Failed to update user:', error)
      toast.error('Failed to update user')
    } finally {
      setUpdating(false)
    }
  }

  const resetForm = () => {
    setEditingUser(null)
    setFormData({
      email: '',
      firstName: '',
      lastName: '',
      role: 'AGENT',
      tenantId: '',
      department: '',
      callCenterScope: '',
      assignedWarehouseIds: [],
      assignedAreas: '',
      assignedProjectIds: [],
      couldProcess: false,
      workStartDate: '',
      profitConfirmed: '',
      profitUpSell: '',
      profitDownSell: '',
      profitCrossSell: '',
      profitDelivery: '',
      monthlySalary: '',
    })
  }

  const getRoleColor = (role: string) => {
    const colors: Record<string, string> = {
      SUPER_ADMIN: 'bg-violet-50 text-violet-700 rounded-xl',
      BRAND_ADMIN: 'bg-amber-50 text-amber-700 rounded-xl',
      AGENT: 'bg-neutral-100 text-neutral-700 rounded-xl',
    }
    return colors[role] || 'bg-neutral-100 text-neutral-700 rounded-xl'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
      </div>
    )
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Staff Management</h1>
          <p className="text-lg text-neutral-400 mt-2 font-medium">Create and manage staff users.</p>
        </div>
        <Dialog open={open} onOpenChange={(isOpen) => {
          setOpen(isOpen)
          if (!isOpen) {
            resetForm()
          }
        }}>
          <DialogTrigger asChild>
            <Button className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold shadow-sm">
              <Plus className="mr-2 h-4 w-4" />
              Create Staff User
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>{editingUser ? 'Edit Staff User' : 'Create Staff User'}</DialogTitle>
              <DialogDescription>
                {editingUser
                  ? 'Update staff user information. Changes will be synced with Clerk.'
                  : 'Create a new staff user. They will receive an email invitation to set up their account.'}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="user@example.com"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name *</Label>
                    <Input
                      id="firstName"
                      value={formData.firstName}
                      onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      placeholder="John"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name *</Label>
                    <Input
                      id="lastName"
                      value={formData.lastName}
                      onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      placeholder="Doe"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role *</Label>
                  <Select
                    value={formData.role}
                    onValueChange={(value) => {
                      setFormData({
                        ...formData,
                        role: value as 'SUPER_ADMIN' | 'BRAND_ADMIN' | 'AGENT',
                        tenantId: value === 'SUPER_ADMIN' ? '' : formData.tenantId,
                      })
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SUPER_ADMIN">Super Admin (All Projects)</SelectItem>
                      <SelectItem value="BRAND_ADMIN">Brand Admin (One Project)</SelectItem>
                      <SelectItem value="AGENT">Agent (Update Orders Only)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {formData.role !== 'SUPER_ADMIN' && (
                  <div className="space-y-2">
                    <Label htmlFor="tenantId">Project {formData.role === 'BRAND_ADMIN' && '*'}</Label>
                    <Select
                      value={formData.tenantId}
                      onValueChange={(value) => setFormData({ ...formData, tenantId: value })}
                      required={formData.role === 'BRAND_ADMIN'}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a project" />
                      </SelectTrigger>
                      <SelectContent>
                        {tenants.map((tenant) => (
                          <SelectItem key={tenant.id} value={tenant.id}>
                            {tenant.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {formData.role === 'AGENT' && (
                      <p className="text-xs text-muted-foreground">
                        Optional for AGENT role. Leave empty to allow access to all projects.
                      </p>
                    )}
                  </div>
                )}
                {formData.role === 'AGENT' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="department">Department</Label>
                      <Select
                        value={formData.department || '__none__'}
                        onValueChange={(value) => {
                          const dept = value === '__none__' ? '' : value
                          setFormData({
                            ...formData,
                            department: dept as '' | 'DELIVERY' | 'CALL_CENTER' | 'MARKETING',
                            callCenterScope: dept === 'CALL_CENTER' ? formData.callCenterScope : '',
                            assignedWarehouseIds: dept === 'DELIVERY' ? formData.assignedWarehouseIds : [],
                            assignedAreas: dept === 'DELIVERY' ? formData.assignedAreas : '',
                            assignedProjectIds: dept === 'DELIVERY' ? formData.assignedProjectIds : [],
                          })
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">None</SelectItem>
                          <SelectItem value="DELIVERY">Delivery</SelectItem>
                          <SelectItem value="CALL_CENTER">Call Center</SelectItem>
                          <SelectItem value="MARKETING">Marketing (SEO + CMS)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {formData.department === 'CALL_CENTER' && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor="callCenterScope">Call Center Scope</Label>
                          <Select
                            value={formData.callCenterScope}
                            onValueChange={(value) =>
                              setFormData({
                                ...formData,
                                callCenterScope: value as '' | 'FOLLOW_UP_ONLY' | 'CONFIRM_AND_FOLLOW_UP_ALL' | 'CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY',
                              })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select scope" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="FOLLOW_UP_ONLY">Follow-up only</SelectItem>
                              <SelectItem value="CONFIRM_AND_FOLLOW_UP_ALL">Confirm + follow-up (see all)</SelectItem>
                              <SelectItem value="CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY">Confirm + follow-up (confirmed only in follow-up)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="mt-4 space-y-4 rounded-xl border border-neutral-100 bg-neutral-50/40 p-4">
                          <div>
                            <p className="text-sm font-bold text-slate-800">Compensation</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Required fields for call center agents.
                            </p>
                          </div>

                          <div className="flex items-center justify-between">
                            <Label htmlFor="couldProcess" className="text-sm text-slate-700">
                              Could Process
                            </Label>
                            <Switch
                              id="couldProcess"
                              checked={formData.couldProcess}
                              onCheckedChange={(v) =>
                                setFormData({ ...formData, couldProcess: v })
                              }
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="workStartDate">Work Start Date</Label>
                            <Input
                              id="workStartDate"
                              type="date"
                              value={formData.workStartDate}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  workStartDate: e.target.value,
                                })
                              }
                              required
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label htmlFor="profitConfirmed">Profit confirmed</Label>
                              <Input
                                id="profitConfirmed"
                                type="number"
                                min={0}
                                step={1}
                                value={formData.profitConfirmed}
                                onChange={(e) =>
                                  setFormData({ ...formData, profitConfirmed: e.target.value })
                                }
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="profitUpSell">Profit up sell</Label>
                              <Input
                                id="profitUpSell"
                                type="number"
                                min={0}
                                step={1}
                                value={formData.profitUpSell}
                                onChange={(e) =>
                                  setFormData({ ...formData, profitUpSell: e.target.value })
                                }
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="profitDownSell">Profit down sell</Label>
                              <Input
                                id="profitDownSell"
                                type="number"
                                min={0}
                                step={1}
                                value={formData.profitDownSell}
                                onChange={(e) =>
                                  setFormData({ ...formData, profitDownSell: e.target.value })
                                }
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="profitCrossSell">Profit cross sell</Label>
                              <Input
                                id="profitCrossSell"
                                type="number"
                                min={0}
                                step={1}
                                value={formData.profitCrossSell}
                                onChange={(e) =>
                                  setFormData({ ...formData, profitCrossSell: e.target.value })
                                }
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="profitDelivery">Profit delivery</Label>
                              <Input
                                id="profitDelivery"
                                type="number"
                                min={0}
                                step={1}
                                value={formData.profitDelivery}
                                onChange={(e) =>
                                  setFormData({ ...formData, profitDelivery: e.target.value })
                                }
                                required
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="monthlySalary">Monthly salary</Label>
                              <Input
                                id="monthlySalary"
                                type="number"
                                min={0}
                                step={1}
                                value={formData.monthlySalary}
                                onChange={(e) =>
                                  setFormData({ ...formData, monthlySalary: e.target.value })
                                }
                                required
                              />
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                    {formData.department === 'DELIVERY' && (
                      <>
                        <div className="space-y-2">
                          <Label>Assigned Warehouses</Label>
                          <Select
                            value=""
                            onValueChange={(value) => {
                              if (!value || value === '_none') return
                              if (formData.assignedWarehouseIds.includes(value)) return
                              setFormData({
                                ...formData,
                                assignedWarehouseIds: [...formData.assignedWarehouseIds, value],
                              })
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Add warehouse" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="_add" disabled>
                                Add warehouse
                              </SelectItem>
                              {warehouses
                                .filter((w) => !formData.assignedWarehouseIds.includes(w.id))
                                .map((w) => (
                                  <SelectItem key={w.id} value={w.id}>
                                    {w.name} ({w.city})
                                  </SelectItem>
                                ))}
                              {warehouses.length === 0 && (
                                <SelectItem value="_none" disabled>
                                  No warehouses (select project first)
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                          {formData.assignedWarehouseIds.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {formData.assignedWarehouseIds.map((id) => {
                                const w = warehouses.find((x) => x.id === id)
                                return (
                                  <span
                                    key={id}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 text-sm"
                                  >
                                    {w?.name ?? id}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormData({
                                          ...formData,
                                          assignedWarehouseIds: formData.assignedWarehouseIds.filter((x) => x !== id),
                                        })
                                      }
                                      className="text-neutral-500 hover:text-red-600"
                                    >
                                      ×
                                    </button>
                                  </span>
                                )
                              })}
                            </div>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="assignedAreas">Assigned Areas (cities, comma-separated)</Label>
                          <Input
                            id="assignedAreas"
                            value={formData.assignedAreas}
                            onChange={(e) => setFormData({ ...formData, assignedAreas: e.target.value })}
                            placeholder="e.g. Casablanca, Rabat"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Assigned Projects</Label>
                          <p className="text-xs text-muted-foreground">
                            Tenant = Project. Select which projects this delivery agent can see orders for.
                          </p>
                          <Select
                            value=""
                            onValueChange={(value) => {
                              if (!value || value === '_none') return
                              if (formData.assignedProjectIds.includes(value)) return
                              setFormData({
                                ...formData,
                                assignedProjectIds: [...formData.assignedProjectIds, value],
                              })
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Add project" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="_add" disabled>
                                Add project
                              </SelectItem>
                              {tenants
                                .filter((t) => !formData.assignedProjectIds.includes(t.id))
                                .map((t) => (
                                  <SelectItem key={t.id} value={t.id}>
                                    {t.name}
                                  </SelectItem>
                                ))}
                              {tenants.length === 0 && (
                                <SelectItem value="_none" disabled>
                                  No projects available
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                          {formData.assignedProjectIds.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {formData.assignedProjectIds.map((id) => {
                                const project = tenants.find((t) => t.id === id)
                                return (
                                  <span
                                    key={id}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 text-sm"
                                  >
                                    {project?.name ?? id}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormData({
                                          ...formData,
                                          assignedProjectIds: formData.assignedProjectIds.filter((x) => x !== id),
                                        })
                                      }
                                      className="text-neutral-500 hover:text-red-600"
                                    >
                                      ×
                                    </button>
                                  </span>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" className="rounded-xl border-neutral-200 bg-neutral-50 font-semibold" onClick={() => {
                  setOpen(false)
                  resetForm()
                }}>
                  Cancel
                </Button>
                <Button type="submit" disabled={creating || updating} className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold">
                  {(creating || updating) ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {editingUser ? 'Updating...' : 'Creating...'}
                    </>
                  ) : (
                    editingUser ? 'Update User' : 'Create User'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
        <CardHeader className="px-8 pt-8">
          <CardTitle className="text-2xl font-bold text-slate-800">Staff Users</CardTitle>
          <CardDescription className="text-neutral-400 font-medium">All staff users in the system</CardDescription>
        </CardHeader>
        <CardContent className="px-8 pb-8">
          <Table>
            <TableHeader>
              <TableRow className="bg-transparent border-b border-neutral-100 hover:bg-transparent">
                <TableHead className="text-base font-bold text-neutral-400 py-4">Email</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Name</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Role</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Project</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Department</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Scope / Assigned to</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Created</TableHead>
                <TableHead className="text-base font-bold text-neutral-400 py-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-neutral-500 font-medium">
                    No staff users found. Create your first staff user above.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id} className="hover:bg-neutral-50/50 border-b border-neutral-50">
                    <TableCell className="font-bold text-slate-800 py-4">{user.email || user.id}</TableCell>
                    <TableCell className="text-slate-700 py-4">
                      {user.firstName || user.lastName
                        ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || '-'
                        : '-'}
                    </TableCell>
                    <TableCell className="py-4">
                      <span className={`px-2.5 py-1 text-xs font-bold ${getRoleColor(user.role)}`}>
                        {user.role}
                      </span>
                    </TableCell>
                    <TableCell className="text-slate-700 py-4">{user.tenant?.name || 'None'}</TableCell>
                    <TableCell className="text-slate-700 py-4">{user.department || '-'}</TableCell>
                    <TableCell className="text-slate-700 py-4">
                      {user.department === 'CALL_CENTER' && user.callCenterScope
                        ? user.callCenterScope.replace(/_/g, ' ').toLowerCase()
                        : user.department === 'DELIVERY' && (user.assignedWarehouseIds?.length || user.assignedAreas?.length || user.assignedProjects?.length)
                        ? [
                            ...(user.assignedWarehouseIds || []),
                            ...(user.assignedAreas || []),
                            ...(tenants.filter((t) => (user.assignedProjects || []).includes(t.id)).map((t) => t.name) || []),
                          ].join(', ') || '-'
                        : '-'}
                    </TableCell>
                    <TableCell className="text-slate-700 py-4">{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="py-4">
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700"
                        onClick={() => handleEdit(user)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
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

