import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutGrid,
  Package,
  Activity,
  LogOut,
  ChefHat,
  Building2,
  ChevronDown,
  Users,
  Shield,
  X,
  TrendingUp,
  ShoppingCart,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { storesApi } from '@/services/api'
import clsx from 'clsx'
import toast from 'react-hot-toast'

const nav = [
  { to: '/',         label: 'Dashboard',      icon: LayoutGrid },
  { to: '/items',    label: 'Items',           icon: Package },
  { to: '/activity', label: 'Activity Feed',   icon: Activity },
  { to: '/analytics', label: 'Analytics',      icon: TrendingUp,  roles: ['admin', 'manager'] as const },
  { to: '/sales',     label: 'Sales POS',      icon: ShoppingCart },
  { to: '/team',     label: 'Team',            icon: Users },
  { to: '/users',    label: 'User directory',  icon: Shield, roles: ['admin'] as const },
  {
    to: '/organization',
    label: 'Organization',
    icon: Building2,
    roles: ['admin'] as const,
  },
]

const ROLE_COLORS: Record<string, string> = {
  admin:   'bg-amber-500',
  manager: 'bg-sky-500',
  staff:   'bg-emerald-500',
}

export default function Layout() {
  const { user, activeBranch, logout, setActiveBranch } = useAuthStore()
  const navigate = useNavigate()
  const [branchPickerOpen, setBranchPickerOpen] = useState(false)
  const storeId = user?.store_id ?? ''

  const { data: branchOptions = [] } = useQuery({
    queryKey: ['branches', storeId, 'layout'],
    queryFn: () => storesApi.branches(storeId),
    enabled: branchPickerOpen && !!storeId,
  })

  const selectableBranches = branchOptions.filter(b => b.is_active !== false)

  function handleLogout() {
    logout()
    navigate('/login')
  }

  function selectBranch(branchId: string) {
    const b = branchOptions.find(x => x.id === branchId)
    if (!b) return
    setActiveBranch(b)
    setBranchPickerOpen(false)
    toast.success(`Switched to ${b.name}`)
  }

  return (
    <div className="flex h-screen overflow-hidden bg-ink-50">
      <aside className="w-64 flex flex-col bg-ink-900 text-white shrink-0">
        <div className="px-4 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center shrink-0">
              <ChefHat size={15} className="text-white" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm text-white leading-tight truncate">Burger Republic</p>
              <p className="text-white/30 text-[10px] font-mono">Food POS v1.0</p>
            </div>
          </div>
          {activeBranch && (
            <div className="flex items-center gap-2 px-2.5 py-2 bg-white/5 rounded-xl border border-white/10">
              <Building2 size={13} className="text-amber-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-white/80 truncate">{activeBranch.name}</p>
                <p className="text-[10px] text-white/30 truncate">{activeBranch.city}</p>
              </div>
              <button
                type="button"
                onClick={() => setBranchPickerOpen(true)}
                title="Switch branch"
                className="text-white/20 hover:text-amber-400 transition-colors p-0.5"
              >
                <ChevronDown size={12} />
              </button>
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {nav.map(entry => {
            const { to, label, icon: Icon } = entry
            const restricted = 'roles' in entry ? entry.roles : undefined
            if (restricted && user && !(restricted as readonly string[]).includes(user.role)) {
              return null
            }
            return (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) => clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                  isActive
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                )}
              >
                <Icon size={16} />
                {label}
              </NavLink>
            )
          })}
        </nav>

        <div className="px-3 py-4 border-t border-white/10">
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${ROLE_COLORS[user?.role ?? 'staff'] ?? 'bg-ink-500'}`}>
              {user?.user_name?.[0] ?? 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate">{user?.user_name}</p>
              <p className="text-[10px] text-white/40 capitalize">{user?.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex items-center gap-2 w-full px-3 py-2 rounded-xl text-sm text-white/40 hover:text-white hover:bg-white/5 transition-all"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>

      {branchPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm border border-ink-100">
            <div className="flex items-center justify-between px-4 py-3 border-b border-ink-100">
              <p className="font-display font-semibold text-sm text-ink-900">Switch branch</p>
              <button
                type="button"
                onClick={() => setBranchPickerOpen(false)}
                className="p-1 rounded-lg hover:bg-ink-100 text-ink-400"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-2 max-h-72 overflow-y-auto">
              {selectableBranches.length === 0 ? (
                <p className="text-sm text-ink-400 text-center py-6">No active branches</p>
              ) : (
                selectableBranches.map(b => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => selectBranch(b.id)}
                    className={clsx(
                      'w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors mb-1',
                      b.id === activeBranch?.id
                        ? 'bg-amber-50 text-amber-900 font-medium'
                        : 'hover:bg-ink-50 text-ink-700'
                    )}
                  >
                    <span className="block font-medium">{b.name}</span>
                    <span className="text-xs text-ink-400">{b.city}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
