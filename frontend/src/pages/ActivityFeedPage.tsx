import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Activity, Filter, RotateCcw, Loader2, ChevronDown, ChevronUp, Clock, ShoppingCart, Package, Info } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import toast from 'react-hot-toast'
import { auditApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { ActivityFeedEntry, AttributeChange } from '@/types'
import ActionBadge from '@/components/audit/ActionBadge'

const DEMO_USERS = [
  { id: '',        label: 'All users'  },
  { id: 'john',    label: 'John'       },
  { id: 'sarah',   label: 'Sarah'      },
  { id: 'ravi',    label: 'Ravi'       },
  { id: 'meera',   label: 'Meera'      },
  { id: 'admin',   label: 'Admin'      },
]

export default function ActivityFeedPage() {
  const { activeBranch, user } = useAuthStore()
  const branchId = activeBranch?.id ?? ''
  const canRollback = user?.role === 'admin' || user?.role === 'manager'

  const [page, setPage]         = useState(1)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [userId, setUserId]     = useState('')

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['feed', branchId, page, userId],
    queryFn:  () => auditApi.feed({ branch_id: branchId, page, limit: 15, user_id: userId || undefined }),
    enabled:  !!branchId,
  })

  const rollbackMut = useMutation({
    mutationFn: (requestId: string) => auditApi.rollback(requestId),
    onSuccess: (res: { rolled_back: number }) => {
      toast.success(`Rolled back ${res.rolled_back} change(s)`)
      refetch()
    },
    onError: () => toast.error('Rollback failed'),
  })

  function toggleExpand(key: string) {
    setExpanded(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  const entries = ((data?.data ?? []) as ActivityFeedEntry[])

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900">Activity Feed</h1>
          <p className="text-ink-500 text-sm mt-0.5">
            Grouped audit events · 5-minute windows
            {activeBranch ? ` · ${activeBranch.name}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
            <select className="input pl-8 pr-3 py-1.5 text-xs w-36 appearance-none"
              value={userId} onChange={e => { setUserId(e.target.value); setPage(1) }}>
              {DEMO_USERS.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <Loader2 size={24} className="animate-spin text-ink-300" />
        </div>
      ) : entries.length === 0 ? (
        <div className="card flex flex-col items-center py-20 text-ink-300">
          <Activity size={40} className="mb-3" />
          <p className="font-medium text-sm">No activity yet</p>
          <p className="text-xs mt-1">Create or update items and variants to see events here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map(entry => {
            const isOpen   = expanded.has(entry.group_key)
            const hasDetail = (entry.item_changes?.length ?? 0) > 0 || (entry.variant_changes?.length ?? 0) > 0
            
            let Icon = Package
            let iconColor = 'text-ink-600'
            let bgColor = 'bg-ink-100'

            if (entry.entity_type === 'Sale') {
              Icon = ShoppingCart
              iconColor = 'text-emerald-600'
              bgColor = 'bg-emerald-100'
            } else if (entry.entity_type === 'Other') {
              Icon = Info
              iconColor = 'text-blue-600'
              bgColor = 'bg-blue-100'
            }

            return (
              <div key={entry.group_key} className="card overflow-hidden animate-fade-in group hover:shadow-lg transition-all duration-300">
                {/* Main row */}
                <div className="flex items-center gap-4 px-5 py-4">
                  <div className={`w-10 h-10 rounded-xl ${bgColor} flex items-center justify-center ${iconColor} shrink-0 transition-transform group-hover:scale-110`}>
                    <Icon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ink-900 leading-snug">{entry.summary}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[11px] font-medium text-ink-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-ink-300"></span>
                        {entry.user_name}
                      </span>
                      <span className="text-ink-200">·</span>
                      <span className="text-[11px] text-ink-400">
                        {formatDistanceToNow(new Date(entry.window_end), { addSuffix: true })}
                      </span>
                      <span className="text-ink-200">·</span>
                      <span className="flex items-center gap-1 text-[11px] text-ink-400 font-mono">
                        <Clock size={10} />
                        {format(new Date(entry.window_start), 'HH:mm')}–{format(new Date(entry.window_end), 'HH:mm')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ActionBadge action={entry.action} />
                    {hasDetail ? (
                      <button onClick={() => toggleExpand(entry.group_key)}
                        className="p-1.5 rounded-lg hover:bg-ink-100 text-ink-400 transition-colors">
                        {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    ) : (
                      <div className="w-8"></div>
                    )}
                  </div>
                </div>

                {/* Expanded detail */}
                {isOpen && hasDetail && (
                  <div className="border-t border-ink-100 bg-ink-50/70 px-5 py-4 animate-fade-in">
                    {entry.item_changes.length > 0 && (
                      <div className="mb-4">
                        <p className="text-xs font-semibold text-ink-500 uppercase tracking-wide mb-2">Item-level changes</p>
                        <div className="space-y-1.5">
                          {entry.item_changes.map((c, i) => <ChangeRow key={i} change={c} />)}
                        </div>
                      </div>
                    )}
                    {entry.variant_changes.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-ink-500 uppercase tracking-wide mb-2">Variant changes</p>
                        <div className="space-y-4">
                          {entry.variant_changes.map(vc => (
                            <div key={vc.variant_id}>
                              <p className="text-xs font-bold text-ink-700 mb-1.5 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                                {vc.variant_name}
                              </p>
                              <div className="space-y-1.5 ml-3">
                                {vc.changes.map((c, i) => <ChangeRow key={i} change={c} />)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {entry.action === 'UPDATE' && canRollback && (
                      <div className="mt-4 pt-3 border-t border-ink-200 flex justify-end">
                        <button
                          onClick={() => { if (confirm('Roll back all these changes?')) rollbackMut.mutate(entry.group_key) }}
                          disabled={rollbackMut.isPending}
                          className="btn-danger text-xs">
                          {rollbackMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                          Rollback
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {(data?.total_pages ?? 0) > 1 && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="btn-secondary text-xs disabled:opacity-40">← Prev</button>
          <span className="text-sm text-ink-500 font-mono">{page} / {data?.total_pages}</span>
          <button onClick={() => setPage(p => Math.min(data!.total_pages, p + 1))}
            disabled={page === data?.total_pages} className="btn-secondary text-xs disabled:opacity-40">Next →</button>
        </div>
      )}
    </div>
  )
}

function ChangeRow({ change }: { change: AttributeChange }) {
  const fmt = (v: unknown) => {
    if (v === null || v === undefined) return <span className="italic text-ink-300">—</span>
    if (typeof v === 'object') return <span className="font-mono text-[10px]">{JSON.stringify(v)}</span>
    return <span>{String(v)}</span>
  }
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="font-mono text-ink-400 w-32 shrink-0 truncate">{change.attribute}</span>
      <span className="px-2 py-0.5 bg-rose-50 text-rose-600 rounded line-through">{fmt(change.old_value)}</span>
      <span className="text-ink-300">→</span>
      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded">{fmt(change.new_value)}</span>
    </div>
  )
}
