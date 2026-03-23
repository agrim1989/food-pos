import { useQuery } from '@tanstack/react-query'
import { X, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { auditApi } from '@/services/api'
import type { AuditLog } from '@/types'
import ActionBadge from './ActionBadge'

interface Props {
  entityId: string
  title: string
  onClose: () => void
}

export default function AuditHistoryDrawer({ entityId, title, onClose }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ['audit', entityId],
    queryFn:  () => auditApi.entityHistory(entityId),
  })
  const logs = (data?.data ?? []) as AuditLog[]

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-ink-900/30 z-40 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white z-50 shadow-2xl flex flex-col animate-slide-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-ink-100">
          <h2 className="font-display font-semibold text-sm text-ink-900">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-ink-100 text-ink-400 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {isLoading ? (
            <div className="flex justify-center py-10"><Loader2 size={20} className="animate-spin text-ink-300" /></div>
          ) : logs.length === 0 ? (
            <p className="text-sm text-ink-400 text-center py-10">No audit history found.</p>
          ) : (
            logs.map(log => (
              <div key={log.id} className="border border-ink-100 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-ink-100 flex items-center justify-center text-xs font-bold text-ink-600">
                      {log.user_name[0]}
                    </div>
                    <span className="text-xs font-medium text-ink-700">{log.user_name}</span>
                  </div>
                  <ActionBadge action={log.action} />
                </div>

                <p className="text-xs text-ink-400 font-mono mb-2">
                  {format(new Date(log.timestamp), 'dd MMM yyyy, HH:mm:ss')}
                </p>

                {log.changes.length > 0 && (
                  <div className="space-y-1.5 mt-2 pt-2 border-t border-ink-50">
                    {log.changes.map((c, i) => (
                      <div key={i} className="text-xs flex items-center gap-2">
                        <span className="font-mono text-ink-400 w-28 shrink-0 truncate">{c.attribute}</span>
                        <span className="text-rose-500 line-through">{String(c.old_value ?? '—')}</span>
                        <span className="text-ink-300">→</span>
                        <span className="text-emerald-600">{String(c.new_value ?? '—')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}
