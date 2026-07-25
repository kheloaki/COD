'use client'

import { useEffect, useState } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'

interface Tenant {
  id: string
  name: string
  slug: string
}

interface User {
  id: string
  userId?: string
  clerkId: string
  role: 'SUPER_ADMIN' | 'BRAND_ADMIN' | 'AGENT'
  tenantId: string | null
  tenant: Tenant | null
  createdAt: string
}

export function UsersTable() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [formData, setFormData] = useState({
    role: 'AGENT' as 'SUPER_ADMIN' | 'BRAND_ADMIN' | 'AGENT',
    tenantId: '',
  })
  const [tenants, setTenants] = useState<Tenant[]>([])

  useEffect(() => {
    fetchUsers()
    fetchTenants()
  }, [])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/users')
      if (res.ok) {
        const data = await res.json()
        setUsers(data.users || [])
      }
    } catch (error) {
      console.error('Failed to fetch users:', error)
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
    setEditing(user)
    setFormData({
      role: user.role,
      tenantId: user.tenantId || '',
    })
    setOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editing.userId || editing.id,
          clerkId: editing.userId || editing.id,
          role: formData.role,
          tenantId: formData.role === 'SUPER_ADMIN' ? null : formData.tenantId || null,
        }),
      })

      if (res.ok) {
        setOpen(false)
        fetchUsers()
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to update user')
      }
    } catch (error) {
      console.error('Failed to update user:', error)
      alert('Failed to update user')
    }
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
    return <div className="text-center py-8 text-neutral-500 font-medium">Loading users...</div>
  }

  return (
    <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
      <CardHeader className="px-8 pt-8">
        <CardTitle className="text-2xl font-bold text-slate-800">Users</CardTitle>
        <CardDescription className="text-neutral-400 font-medium">Manage user roles and tenant assignments</CardDescription>
      </CardHeader>
      <CardContent className="px-8 pb-8">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-neutral-100 hover:bg-transparent">
              <TableHead className="text-base font-bold text-neutral-400 py-4">Clerk ID</TableHead>
              <TableHead className="text-base font-bold text-neutral-400 py-4">Role</TableHead>
              <TableHead className="text-base font-bold text-neutral-400 py-4">Tenant</TableHead>
              <TableHead className="text-base font-bold text-neutral-400 py-4">Created</TableHead>
              <TableHead className="text-base font-bold text-neutral-400 py-4">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-neutral-500 font-medium">
                  No users found. Users will appear here after they sign up via Clerk.
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id} className="hover:bg-neutral-50/50 border-b border-neutral-50">
                  <TableCell className="font-mono text-sm text-slate-700 py-4">{user.id}</TableCell>
                  <TableCell className="py-4">
                    <span className={`px-2.5 py-1 text-xs font-bold ${getRoleColor(user.role)}`}>
                      {user.role}
                    </span>
                  </TableCell>
                  <TableCell className="text-slate-700 py-4">{user.tenant?.name || 'None'}</TableCell>
                  <TableCell className="text-slate-700 py-4">{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell className="py-4">
                    <Button variant="outline" size="sm" className="rounded-xl border-neutral-200 bg-neutral-50 font-semibold text-slate-700" onClick={() => handleEdit(user)}>
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit User Role</DialogTitle>
              <DialogDescription>
                Update user role and tenant assignment
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="role">Role</Label>
                  <select
                    id="role"
                    value={formData.role}
                    onChange={(e) => {
                      setFormData({
                        ...formData,
                        role: e.target.value as 'SUPER_ADMIN' | 'BRAND_ADMIN' | 'AGENT',
                        tenantId: e.target.value === 'SUPER_ADMIN' ? '' : formData.tenantId,
                      })
                    }}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 py-2"
                  >
                    <option value="SUPER_ADMIN">Super Admin (All Tenants)</option>
                    <option value="BRAND_ADMIN">Brand Admin (One Tenant)</option>
                    <option value="AGENT">Agent (Update Orders Only)</option>
                  </select>
                </div>
                {formData.role !== 'SUPER_ADMIN' && (
                  <div>
                    <Label htmlFor="tenantId">Tenant ID (optional for AGENT)</Label>
                    <Input
                      id="tenantId"
                      value={formData.tenantId}
                      onChange={(e) => setFormData({ ...formData, tenantId: e.target.value })}
                      placeholder="Enter tenant ID"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Leave empty for AGENT role. Required for BRAND_ADMIN.
                    </p>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button type="submit" className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold">Update User</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}

