import { useMemo, useState, FormEvent } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Users, Plus, Pencil, UserX, Loader2, X, Shield, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { usersApi, storesApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { TeamUser, User, CreateUserDTO, UpdateUserDTO, Branch } from '@/types'

function branchSubset(inner: string[], outer: string[]): boolean {
  if (!inner.length) return false
  return inner.every(id => outer.includes(id))
}

function managerScopedToTarget(actor: User, target: TeamUser): boolean {
  if (actor.role !== 'manager') return false
  if (target.role !== 'staff' && target.role !== 'manager') return false
  return branchSubset(target.allowed_branch_ids, actor.allowed_branch_ids)
}

function canEditTeamMember(actor: User | null, target: TeamUser): boolean {
  if (!actor) return false
  if (actor.user_id === target.id) return true
  if (actor.role === 'admin') return true
  if (actor.role === 'manager') return managerScopedToTarget(actor, target)
  return false
}

function canDeactivate(actor: User | null, target: TeamUser): boolean {
  if (!actor || actor.user_id === target.id) return false
  if (actor.role === 'admin') return true
  return actor.role === 'manager' && managerScopedToTarget(actor, target)
}

function branchLabelMap(branches: Branch[]): Record<string, string> {
  return Object.fromEntries(branches.map(b => [b.id, b.name]))
}

type ModalMode = 'create' | 'edit'

/** Admin-only full directory (managers use Team + branch roster). */
export default function UsersPage() {
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const storeId = user?.store_id ?? ''

  const [modal, setModal] = useState<ModalMode | null>(null)
  const [editing, setEditing] = useState<TeamUser | null>(null)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'manager' | 'staff'>('staff')
  const [branchIds, setBranchIds] = useState<string[]>([])
  const [isActive, setIsActive] = useState(true)

  const [searchQuery, setSearchQuery] = useState('')
  const [filterBranchId, setFilterBranchId] = useState('')
  const [filterRole, setFilterRole] = useState('')

  const { data: team = [], isLoading } = useQuery({
    queryKey: ['users', storeId],
    queryFn: usersApi.list,
    enabled: !!storeId && !!user && user.role === 'admin',
  })

  const { data: branches = [] } = useQuery({
    queryKey: ['branches', storeId],
    queryFn: () => storesApi.branches(storeId),
    enabled: !!storeId,
  })

  const labels = useMemo(() => branchLabelMap(branches), [branches])

  const filteredTeam = useMemo(() => {
    return team.filter(t => {
      const matchesSearch = 
        t.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.email.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesBranch = !filterBranchId || t.allowed_branch_ids.includes(filterBranchId) || t.role === 'admin';
      const matchesRole = !filterRole || t.role === filterRole;

      return matchesSearch && matchesBranch && matchesRole;
    })
  }, [team, searchQuery, filterBranchId, filterRole])

  function openCreate() {
    setEditing(null)
    setUsername('')
    setPassword('')
    setFullName('')
    setEmail('')
    setRole('staff')
    setBranchIds([])
    setIsActive(true)
    setModal('create')
  }

  function openEdit(t: TeamUser) {
    setEditing(t)
    setUsername(t.username)
    setPassword('')
    setFullName(t.full_name)
    setEmail(t.email)
    setRole(t.role as 'admin' | 'manager' | 'staff')
    setBranchIds([...t.allowed_branch_ids])
    setIsActive(t.is_active)
    setModal('edit')
  }

  function closeModal() {
    setModal(null)
    setEditing(null)
  }

  function toggleBranch(id: string) {
    setBranchIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const createMut = useMutation({
    mutationFn: (dto: CreateUserDTO) => usersApi.create(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      qc.invalidateQueries({ queryKey: ['branch-summary'] })
      qc.invalidateQueries({ queryKey: ['branch-roster'] })
      closeModal()
      toast.success('User created')
    },
    onError: (e: { response?: { data?: { detail?: string } } }) => {
      toast.error(e.response?.data?.detail ?? 'Could not create user')
    },
  })

  const updateMut = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateUserDTO }) => usersApi.update(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      qc.invalidateQueries({ queryKey: ['branch-summary'] })
      qc.invalidateQueries({ queryKey: ['branch-roster'] })
      closeModal()
      toast.success('User updated')
    },
    onError: (e: { response?: { data?: { detail?: string } } }) => {
      toast.error(e.response?.data?.detail ?? 'Could not update user')
    },
  })

  const deactivateMut = useMutation({
    mutationFn: (id: string) => usersApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      qc.invalidateQueries({ queryKey: ['branch-summary'] })
      qc.invalidateQueries({ queryKey: ['branch-roster'] })
      toast.success('User deactivated')
    },
    onError: (e: { response?: { data?: { detail?: string } } }) => {
      toast.error(e.response?.data?.detail ?? 'Could not deactivate user')
    },
  })

  const editingSelf = !!(editing && user && editing.id === user.user_id)
  const showBranchPick =
    !editingSelf &&
    branches.length > 0 &&
    (modal === 'create' ? role !== 'admin' : role !== 'admin')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return

    if (modal === 'create') {
      const dto: CreateUserDTO = {
        username,
        password,
        full_name: fullName,
        email,
        role,
        allowed_branch_ids: role === 'admin' ? [] : branchIds,
      }
      if (!dto.username.trim()) {
        toast.error('Username is required')
        return
      }
      if (dto.role !== 'admin' && dto.allowed_branch_ids.length === 0) {
        toast.error('Select at least one branch')
        return
      }
      createMut.mutate(dto)
      return
    }

    if (modal === 'edit' && editing) {
      const dto: UpdateUserDTO = {
        full_name: fullName,
        email,
        ...(password.trim() ? { password: password.trim() } : {}),
      }
      if (editing.id !== user.user_id) {
        dto.role = role
        if (role === 'admin') dto.allowed_branch_ids = []
        else dto.allowed_branch_ids = branchIds
        dto.is_active = isActive
      }
      updateMut.mutate({ id: editing.id, dto })
    }
  }

  if (user?.role !== 'admin') {
    return null
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900 flex items-center gap-2">
            <Users size={26} className="text-amber-500" />
            User directory
          </h1>
          <p className="text-ink-500 text-sm mt-0.5">
            Admin only: full details for everyone in this store. Branch-level views live under Team.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus size={16} /> Add user
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-center gap-4 bg-white p-4 rounded-2xl border border-ink-100 shadow-sm animate-in slide-in-from-top-2 duration-300">
        <div className="relative flex-1 group w-full">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400 group-focus-within:text-amber-500 transition-colors">
            <Search size={18} />
          </div>
          <input
            type="text"
            placeholder="Search by name, username, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-ink-50/50 border border-transparent rounded-xl text-sm font-medium text-ink-700 outline-none focus:bg-white focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 transition-all"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={filterBranchId}
            onChange={(e) => setFilterBranchId(e.target.value)}
            className="flex-1 md:flex-none px-4 py-2 bg-white border border-ink-100 rounded-xl text-sm font-semibold text-ink-700 outline-none focus:border-amber-500 transition-all appearance-none cursor-pointer"
          >
            <option value="">All Locations</option>
            {branches.map(b => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>

          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="flex-1 md:flex-none px-4 py-2 bg-white border border-ink-100 rounded-xl text-sm font-semibold text-ink-700 outline-none focus:border-amber-500 transition-all appearance-none cursor-pointer"
          >
            <option value="">All Roles</option>
            <option value="admin">Admins</option>
            <option value="manager">Managers</option>
            <option value="staff">Staff</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 size={24} className="animate-spin text-ink-300" />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-100 bg-ink-50/80 text-left text-ink-500 text-xs uppercase tracking-wide">
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Username</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Branches</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTeam.map(t => (
                  <tr key={t.id} className="border-b border-ink-50 hover:bg-ink-50/40">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-900">{t.full_name}</p>
                      <p className="text-xs text-ink-400">{t.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-600">{t.username}</td>
                    <td className="px-4 py-3 capitalize">
                      <span
                        className={
                          t.role === 'admin'
                            ? 'text-amber-600 font-medium'
                            : t.role === 'manager'
                              ? 'text-sky-600'
                              : 'text-ink-600'
                        }
                      >
                        {t.role}
                        {t.role === 'admin' && (
                          <Shield size={12} className="inline ml-1 -mt-0.5 opacity-70" aria-label="Superuser" />
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-600 text-xs max-w-[200px]">
                      {t.role === 'admin' ? (
                        <span className="text-ink-400">All branches</span>
                      ) : (
                        (t.allowed_branch_ids ?? []).map(id => labels[id] ?? id).join(', ') || '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {t.is_active ? (
                        <span className="text-emerald-600 text-xs font-medium">Active</span>
                      ) : (
                        <span className="text-ink-400 text-xs">Inactive</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {canEditTeamMember(user, t) && (
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-ink-600 hover:bg-ink-100"
                        >
                          <Pencil size={13} /> Edit
                        </button>
                      )}
                      {t.is_active && canDeactivate(user, t) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Deactivate ${t.full_name}? They will no longer be able to sign in.`))
                              deactivateMut.mutate(t.id)
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <UserX size={13} /> Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {team.length === 0 && (
            <p className="text-center text-ink-400 text-sm py-12">No users in this store yet.</p>
          )}
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto border border-ink-100">
            <div className="flex items-center justify-between px-5 py-4 border-b border-ink-100">
              <h2 className="font-display font-semibold text-ink-900">
                {modal === 'create' ? 'Add user' : 'Edit user'}
              </h2>
              <button type="button" onClick={closeModal} className="p-1 rounded-lg hover:bg-ink-100 text-ink-400">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {modal === 'create' && (
                <div>
                  <label className="label">Username</label>
                  <input
                    className="input"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
              )}
              {modal === 'create' ? (
                <div>
                  <label className="label">Password</label>
                  <input
                    type="password"
                    className="input"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    minLength={4}
                    autoComplete="new-password"
                  />
                </div>
              ) : (
                <div>
                  <label className="label">New password (optional)</label>
                  <input
                    type="password"
                    className="input"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    minLength={password.trim() ? 4 : undefined}
                    autoComplete="new-password"
                  />
                  <p className="text-xs text-ink-400 mt-1">Leave empty to keep the current password.</p>
                </div>
              )}
              <div>
                <label className="label">Full name</label>
                <input className="input" value={fullName} onChange={e => setFullName(e.target.value)} required />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} required />
              </div>
              {(modal === 'create' || (editing && editing.id !== user?.user_id)) && (
                <div>
                  <label className="label">Role</label>
                  <select
                    className="input"
                    value={role}
                    onChange={e => setRole(e.target.value as typeof role)}
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin (superuser)</option>
                  </select>
                </div>
              )}
              {modal === 'edit' && editing && editing.id !== user?.user_id && (
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
                  <span className="text-ink-700">Account active (can sign in)</span>
                </label>
              )}
              {showBranchPick && branches.length > 0 && (
                <div>
                  <label className="label">Branches</label>
                  <div className="space-y-2 mt-1 border border-ink-100 rounded-xl p-3 max-h-40 overflow-y-auto">
                    {branches.map(b => (
                      <label key={b.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={branchIds.includes(b.id)}
                          onChange={() => toggleBranch(b.id)}
                        />
                        <span>{b.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={closeModal} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMut.isPending || updateMut.isPending}
                  className="btn-primary flex-1 justify-center"
                >
                  {createMut.isPending || updateMut.isPending ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : modal === 'create' ? (
                    'Create'
                  ) : (
                    'Save'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
