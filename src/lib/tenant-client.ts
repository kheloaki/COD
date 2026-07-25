export type TenantSelection = { mode: 'all' } | { mode: 'one'; tenantId: string }

const STORAGE_KEY = 'cg_admin_tenant'

export function getTenantSelection(): TenantSelection {
  if (typeof window === 'undefined') return { mode: 'all' }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { mode: 'all' }
    const parsed = JSON.parse(raw)
    if (parsed?.mode === 'one' && typeof parsed.tenantId === 'string') return parsed
    return { mode: 'all' }
  } catch {
    return { mode: 'all' }
  }
}

export function setTenantSelection(sel: TenantSelection) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sel))
}

export function buildTenantQuery(sel: TenantSelection): string {
  if (sel.mode === 'one') {
    const params = new URLSearchParams({ tenantId: sel.tenantId })
    return `?${params.toString()}`
  }
  return ''
}


