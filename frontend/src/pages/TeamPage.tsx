import { useMemo, useState, FormEvent } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Users, Plus, Pencil, UserX, Loader2, X, Shield } from 'lucide-react'
import toast from 'react-hot-toast'
import { usersApi, storesApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { User, CreateUserDTO, UpdateUserDTO, Branch, UserRosterEntry } from '@/types'

type TeamSubject = { id: string; role: string; allowed_branch_ids: string[] }

function branchSubset(inner: string[], outer: string[]): boolean {
  if (!inner.length) return false
  return inner.every(id => outer.includes(id))
}

function managerScopedToTarget(actor: User, target: TeamSubject): boolean {
  if (actor.role !== 'manager') return false
  if (target.role !== 'staff' && target.role !== 'manager') return false
  return branchSubset(target.allowed_branch_ids, actor.allowed_branch_ids)
}

function canEditRoster(actor: User | null, target: UserRosterEntry): boolean {
  if (!actor) return false
  if (actor.user_id === target.id) return true
  if (actor.role === 'manager') return managerScopedToTarget(actor, target)
  return false
}

function canDeactivateRoster(actor: User | null, target: UserRosterEntry): boolean {
  if (!actor || actor.user_id === target.id) return false
  return actor.role === 'manager' && managerScopedToTarget(actor, target)
}

function branchLabelMap(branches: Branch[]): Record<string, string> {
  return Object.fromEntries(branches.map(b => [b.id, b.name]))
}

type ModalMode = 'create' | 'edit'

export default function TeamPage() {
  const qc = useQueryClient()
  const { user, activeBranch } = useAuthStore()
  const storeId = user?.store_id ?? ''
  const branchId = activeBranch?.id ?? ''
  const isAdmin = user?.role === 'admin'
  const isManager = user?.role === 'manager'
  const isStaff = user?.role === 'staff'

  const [modal, setModal] = useState<ModalMode | null>(null)
  const [editing, setEditing] = useState<UserRosterEntry | null>(null)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'manager' | 'staff'>('staff')
  const [branchIds, setBranchIds] = useState<string[]>([])

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['branch-summary', branchId],
    queryFn: () => usersApi.branchSummary(branchId),
    enabled: !!branchId,
  })

  const { data: roster = [], isLoading: rosterLoading } = useQuery({
    queryKey: ['branch-roster', branchId],
    queryFn: () => usersApi.branchRoster(branchId),
    enabled: !!branchId && isManager,
  })

  const { data: branches = [] } = useQuery({
    queryKey: ['branches', storeId],
    queryFn: () => storesApi.branches(storeId),
    enabled: !!storeId,
  })

  const labels = useMemo(() => branchLabelMap(branches), [branches])

  function invalidateTeam() {
    qc.invalidateQueries({ queryKey: ['branch-summary', branchId] })
    qc.invalidateQueries({ queryKey: ['branch-roster', branchId] })
    qc.invalidateQueries({ queryKey: ['users'] })
  }

  function openCreate() {
    setEditing(null)
    setUsername('')
    setPassword('')
    setFullName('')
    setEmail('')
    setRole('staff')
    setBranchIds(branchId ? [branchId] : [])
    setModal('create')
  }

  function openEdit(t: UserRosterEntry) {
    setEditing(t)
    setUsername(t.username)
    setPassword('')
    if (user && t.id === user.user_id) {
      setFullName(user.user_name)
      setEmail('')
    } else {
      setFullName('')
      setEmail('')
    }
    setRole(t.role as 'manager' | 'staff')
    setBranchIds([...t.allowed_branch_ids])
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
      invalidateTeam()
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
      invalidateTeam()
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
      invalidateTeam()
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
    (modal === 'create' || (modal === 'edit' && editing && (editing.role === 'staff' || editing.role === 'manager')))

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
        allowed_branch_ids: branchIds,
      }
      if (!dto.username.trim() || !dto.full_name.trim() || !dto.email.trim()) {
        toast.error('Username, full name, and email are required')
        return
      }
      if (dto.allowed_branch_ids.length === 0) {
        toast.error('Select at least one branch')
        return
      }
      createMut.mutate(dto)
      return
    }

    if (modal === 'edit' && editing) {
      const dto: UpdateUserDTO = {}
      if (password.trim()) dto.password = password.trim()

      if (editingSelf) {
        if (fullName.trim()) dto.full_name = fullName.trim()
        if (email.trim()) dto.email = email.trim()
      } else if (isManager) {
        if (fullName.trim()) dto.full_name = fullName.trim()
        if (email.trim()) dto.email = email.trim()
        dto.allowed_branch_ids = branchIds
      }

      if (Object.keys(dto).length === 0) {
        toast.error('Change password, name, email, or branches to save')
        return
      }
      updateMut.mutate({ id: editing.id, dto })
    }
  }

  if (!branchId) {
    return (
      <div className="p-8">
        <p className="text-ink-500 text-sm">Select a branch from the sidebar.</p>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-start justify-between mb-8 gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900 flex items-center gap-2">
            <Users size={26} className="text-amber-500" />
            Team
          </h1>
          <p className="text-ink-500 text-sm mt-0.5">
            {activeBranch?.name} — active staff and managers assigned to this branch.
          </p>
        </div>
        {isAdmin && (
          <Link to="/users" className="btn-secondary text-sm shrink-0">
            <Shield size={14} /> Full user directory
          </Link>
        )}
      </div>

      {summaryLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={24} className="animate-spin text-ink-300" />
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 gap-4 mb-8 max-w-md">
          <div className="card p-5">
            <p className="text-3xl font-display font-bold text-ink-900">{summary.staff_count}</p>
            <p className="text-xs text-ink-500 mt-1">Staff (this branch)</p>
          </div>
          <div className="card p-5">
            <p className="text-3xl font-display font-bold text-ink-900">{summary.manager_count}</p>
            <p className="text-xs text-ink-500 mt-1">Managers (this branch)</p>
          </div>
        </div>
      ) : null}

      {isStaff && (
        <p className="text-sm text-ink-400 border border-ink-100 rounded-xl p-4 bg-ink-50/50">
          Counts above include everyone with this branch in their assignment. For privacy, names and accounts are not listed here.
        </p>
      )}

      {isManager && (
        <>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-ink-900">Branch roster</h2>
            <button type="button" onClick={openCreate} className="btn-primary text-sm">
              <Plus size={16} /> Add user
            </button>
          </div>

          {rosterLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 size={24} className="animate-spin text-ink-300" />
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-ink-100 bg-ink-50/80 text-left text-ink-500 text-xs uppercase">
                      <th className="px-4 py-3 font-medium">Username</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">Branches</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map(row => (
                      <tr key={row.id} className="border-b border-ink-50 hover:bg-ink-50/40">
                        <td className="px-4 py-3 font-mono text-xs text-ink-700">{row.username}</td>
                        <td className="px-4 py-3 capitalize text-ink-600">{row.role}</td>
                        <td className="px-4 py-3 text-ink-600 text-xs max-w-[200px]">
                          {(row.allowed_branch_ids ?? []).map(id => labels[id] ?? id).join(', ') || '—'}
                        </td>
                        <td className="px-4 py-3">
                          {row.is_active ? (
                            <span className="text-emerald-600 text-xs font-medium">Active</span>
                          ) : (
                            <span className="text-ink-400 text-xs">Inactive</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right space-x-1">
                          {canEditRoster(user, row) && (
                            <button
                              type="button"
                              onClick={() => openEdit(row)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-ink-600 hover:bg-ink-100"
                            >
                              <Pencil size={13} /> Edit
                            </button>
                          )}
                          {row.is_active && canDeactivateRoster(user, row) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Deactivate @${row.username}? They will no longer be able to sign in.`))
                                  deactivateMut.mutate(row.id)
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
              {roster.length === 0 && (
                <p className="text-center text-ink-400 text-sm py-12">No staff or managers on this branch.</p>
              )}
            </div>
          )}
        </>
      )}

      {isAdmin && (
        <p className="text-sm text-ink-400 mt-6">
          Use <strong>Full user directory</strong> to view emails, all store users, and admin accounts. This page shows branch-scoped counts only.
        </p>
      )}

      {modal && isManager && (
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
                </div>
              )}
              {modal === 'create' && (
                <>
                  <div>
                    <label className="label">Full name</label>
                    <input className="input" value={fullName} onChange={e => setFullName(e.target.value)} required />
                  </div>
                  <div>
                    <label className="label">Email</label>
                    <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} required />
                  </div>
                </>
              )}
              {modal === 'edit' && editingSelf && (
                <>
                  <div>
                    <label className="label">Full name</label>
                    <input className="input" value={fullName} onChange={e => setFullName(e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Email</label>
                    <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} />
                  </div>
                </>
              )}
              {modal === 'edit' && !editingSelf && (
                <p className="text-xs text-ink-400">
                  Optional: set a new display name or contact email for this account. Leave blank to leave unchanged.
                </p>
              )}
              {modal === 'edit' && !editingSelf && (
                <>
                  <div>
                    <label className="label">Full name (optional)</label>
                    <input className="input" value={fullName} onChange={e => setFullName(e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Email (optional)</label>
                    <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} />
                  </div>
                </>
              )}
              {modal === 'create' && (
                <div>
                  <label className="label">Role</label>
                  <select
                    className="input"
                    value={role}
                    onChange={e => setRole(e.target.value as 'staff' | 'manager')}
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
              )}
              {showBranchPick && (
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
