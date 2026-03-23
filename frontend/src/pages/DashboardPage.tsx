import { useQuery } from '@tanstack/react-query'
import { Package, Activity, TrendingUp, Users, ArrowRight, Building2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { itemsApi, auditApi, usersApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { formatDistanceToNow } from 'date-fns'
import type { ActivityFeedEntry } from '@/types'
import ActionBadge from '@/components/audit/ActionBadge'

export default function DashboardPage() {
  const { user, activeBranch } = useAuthStore()
  const branchId = activeBranch?.id ?? ''

  const { data: items = [] } = useQuery({
    queryKey: ['items', branchId],
    queryFn:  () => itemsApi.list(branchId),
    enabled:  !!branchId,
  })

  const { data: feed } = useQuery({
    queryKey: ['feed', branchId],
    queryFn:  () => auditApi.feed({ branch_id: branchId, limit: 5 }),
    enabled:  !!branchId,
  })

  const { data: teamSummary } = useQuery({
    queryKey: ['branch-summary', branchId],
    queryFn: () => usersApi.branchSummary(branchId),
    enabled: !!branchId,
  })

  const categories = new Set(items.map(i => i.category)).size
  const staffN = teamSummary?.staff_count ?? 0
  const mgrN = teamSummary?.manager_count ?? 0
  const teamTotal = staffN + mgrN

  const stats = [
    { label: 'Total Items',    value: items.length, icon: Package,    color: 'bg-amber-50 text-amber-500'   },
    { label: 'Categories',     value: categories,   icon: TrendingUp, color: 'bg-sky-50 text-sky-500'       },
    { label: 'Recent Actions', value: feed?.total ?? 0, icon: Activity, color: 'bg-emerald-50 text-emerald-500' },
    {
      label: 'Team (this branch)',
      value: teamTotal,
      sub: `${staffN} staff · ${mgrN} managers`,
      icon: Users,
      color: 'bg-rose-50 text-rose-500',
    },
  ]

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900">
            Good morning, {user?.user_name?.split(' ')[0]} 👋
          </h1>
          <p className="text-ink-500 text-sm mt-1">
            Here's what's happening at your store today.
          </p>
        </div>
        {activeBranch && (
          <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-100 rounded-xl">
            <Building2 size={14} className="text-amber-500" />
            <div>
              <p className="text-xs font-semibold text-amber-700">{activeBranch.name} Branch</p>
              <p className="text-[10px] text-amber-500">{activeBranch.address}</p>
            </div>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="card p-5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${color}`}>
              <Icon size={18} />
            </div>
            <p className="font-display font-bold text-2xl text-ink-900">{value}</p>
            <p className="text-xs text-ink-500 mt-0.5">{label}</p>
            {sub && <p className="text-[10px] text-ink-400 mt-1 font-mono">{sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Recent Items */}
        <div className="lg:col-span-2 card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-sm text-ink-900">Recent Items</h2>
            <Link to="/items" className="text-xs text-amber-500 hover:text-amber-600 flex items-center gap-1">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          <div className="space-y-1">
            {items.slice(0, 6).map(item => (
              <Link key={item.id} to={`/items/${item.id}`}
                className="flex items-center justify-between p-2.5 rounded-xl hover:bg-ink-50 transition-colors group">
                <div>
                  <p className="text-sm font-medium text-ink-900 group-hover:text-amber-600 transition-colors">{item.name}</p>
                  <p className="text-xs text-ink-400">{item.brand} · {item.category}</p>
                </div>
                <ArrowRight size={14} className="text-ink-200 group-hover:text-amber-500 transition-colors" />
              </Link>
            ))}
            {items.length === 0 && (
              <p className="text-sm text-ink-400 text-center py-6">No items in this branch</p>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-3 card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-sm text-ink-900">Recent Activity</h2>
            <Link to="/activity" className="text-xs text-amber-500 hover:text-amber-600 flex items-center gap-1">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          <div className="space-y-2">
            {((feed?.data ?? []) as ActivityFeedEntry[]).map(entry => (
              <div key={entry.group_key}
                className="flex items-start gap-3 p-3 rounded-xl hover:bg-ink-50 transition-colors">
                <div className="w-7 h-7 rounded-full bg-ink-100 flex items-center justify-center text-xs font-bold text-ink-600 shrink-0 mt-0.5">
                  {entry.user_name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink-800 leading-snug">{entry.summary}</p>
                  <p className="text-xs text-ink-400 mt-0.5">
                    {formatDistanceToNow(new Date(entry.window_end), { addSuffix: true })}
                  </p>
                </div>
                <ActionBadge action={entry.action} />
              </div>
            ))}
            {!feed?.data?.length && (
              <p className="text-sm text-ink-400 text-center py-6">No activity yet — make some changes!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
