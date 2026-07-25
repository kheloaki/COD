export type CallCenterFilterKey =
  | 'all'
  | 'new'
  | 'processing'
  | 'confirmed'
  | 'rdv'
  | 'not_answered'
  | 'ready'
  | 'delivered'
  | 'unreachable'
  | 'canceled'
  | 'return'

export type CallCenterOrderForFilter = {
  status: string
  callbackTime?: string | null
  notes?: string | null
  statusNotes?: Record<string, string> | null
}

export const CALL_CENTER_FILTERS: {
  key: CallCenterFilterKey
  label: string
  activeClass: string
  idleClass: string
}[] = [
  { key: 'all', label: 'All', activeClass: 'bg-[#1a56a8] text-white border-[#1a56a8]', idleClass: 'bg-white text-slate-700 border-slate-200 hover:border-slate-300' },
  { key: 'new', label: 'New', activeClass: 'bg-slate-600 text-white border-slate-600', idleClass: 'bg-white text-slate-600 border-slate-200' },
  { key: 'processing', label: 'Processing', activeClass: 'bg-amber-500 text-white border-amber-500', idleClass: 'bg-white text-amber-700 border-amber-200' },
  { key: 'confirmed', label: 'Confirmed', activeClass: 'bg-sky-600 text-white border-sky-600', idleClass: 'bg-white text-sky-700 border-sky-200' },
  { key: 'rdv', label: 'RDV', activeClass: 'bg-emerald-600 text-white border-emerald-600', idleClass: 'bg-white text-emerald-700 border-emerald-300' },
  { key: 'not_answered', label: 'Not answered', activeClass: 'bg-emerald-600 text-white border-emerald-600', idleClass: 'bg-white text-emerald-700 border-emerald-300' },
  { key: 'ready', label: 'Ready', activeClass: 'bg-violet-600 text-white border-violet-600', idleClass: 'bg-white text-violet-700 border-violet-300' },
  { key: 'delivered', label: 'Delivered', activeClass: 'bg-emerald-600 text-white border-emerald-600', idleClass: 'bg-white text-emerald-700 border-emerald-300' },
  { key: 'unreachable', label: 'Unreachable', activeClass: 'bg-sky-600 text-white border-sky-600', idleClass: 'bg-white text-sky-700 border-sky-200' },
  { key: 'canceled', label: 'Canceled', activeClass: 'bg-sky-600 text-white border-sky-600', idleClass: 'bg-white text-sky-700 border-sky-200' },
  { key: 'return', label: 'Return', activeClass: 'bg-rose-600 text-white border-rose-600', idleClass: 'bg-white text-rose-700 border-rose-300' },
]

export function getCallCenterBucket(order: CallCenterOrderForFilter): CallCenterFilterKey {
  const sn = (order.statusNotes as Record<string, string> | null) || {}

  if (order.status === 'RETURNED') return 'return'
  if (order.status === 'DELIVERED') return 'delivered'
  if (order.status === 'SHIPPED') return 'ready'
  if (order.status === 'CONFIRMED') return 'confirmed'
  if (order.status === 'REFUSED') {
    const outcome = (sn.outcome || '').toLowerCase()
    if (outcome.includes('wrong') || outcome.includes('unreachable')) return 'unreachable'
    return 'canceled'
  }
  if (order.status === 'LEAD') {
    if (sn.no_reply) return 'not_answered'
    if (order.callbackTime) return 'rdv'
    if (sn.processing === '1' || order.notes?.trim()) return 'processing'
    return 'new'
  }
  return 'new'
}

export function matchesCallCenterFilter(
  order: CallCenterOrderForFilter,
  filter: CallCenterFilterKey
): boolean {
  if (filter === 'all') return true
  return getCallCenterBucket(order) === filter
}

export function countByCallCenterFilter(
  orders: CallCenterOrderForFilter[]
): Record<CallCenterFilterKey, number> {
  const counts: Record<CallCenterFilterKey, number> = {
    all: orders.length,
    new: 0,
    processing: 0,
    confirmed: 0,
    rdv: 0,
    not_answered: 0,
    ready: 0,
    delivered: 0,
    unreachable: 0,
    canceled: 0,
    return: 0,
  }
  for (const order of orders) {
    const bucket = getCallCenterBucket(order)
    counts[bucket] += 1
  }
  return counts
}

export function matchesCallCenterAgent(
  order: CallCenterOrderForFilter & { statusNotes?: Record<string, string> | null },
  agentId: string
): boolean {
  if (agentId === 'all') return true
  const sn = order.statusNotes || {}
  return (
    sn.agent_user_id === agentId ||
    sn.processed_by_user_id === agentId ||
    sn.agent_clerk_id === agentId ||
    sn.processed_by_clerk_id === agentId
  )
}

export function agentInitials(firstName?: string | null, lastName?: string | null, email?: string | null): string {
  const f = firstName?.trim()
  const l = lastName?.trim()
  if (f && l) return `${f[0]}${l[0]}`.toUpperCase()
  if (f) return f.slice(0, 2).toUpperCase()
  if (email) return email.slice(0, 2).toUpperCase()
  return '??'
}

export function getOrderAgentUserId(statusNotes?: Record<string, string> | null): string | null {
  if (!statusNotes) return null
  return (
    statusNotes.agent_user_id ||
    statusNotes.processed_by_user_id ||
    statusNotes.agent_clerk_id ||
    statusNotes.processed_by_clerk_id ||
    null
  )
}

/** @deprecated Use getOrderAgentUserId */
export const getOrderAgentClerkId = getOrderAgentUserId

export function getStatusBadgeLabel(order: CallCenterOrderForFilter): string {
  const bucket = getCallCenterBucket(order)
  const found = CALL_CENTER_FILTERS.find((f) => f.key === bucket)
  return found?.label ?? order.status
}
