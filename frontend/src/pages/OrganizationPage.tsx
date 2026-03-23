import { useState, FormEvent } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, Pencil, Plus, Loader2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { storesApi, orgApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { Store, Branch, StoreUpdateDTO, BranchCreateDTO, BranchUpdateDTO } from '@/types'

export default function OrganizationPage() {
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const storeId = user?.store_id ?? ''

  const [storeModal, setStoreModal] = useState(false)
  const [branchModal, setBranchModal] = useState<'create' | 'edit' | null>(null)
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null)

  const [sName, setSName] = useState('')
  const [sOwner, setSOwner] = useState('')
  const [sEmail, setSEmail] = useState('')
  const [sPhone, setSPhone] = useState('')
  const [sAddress, setSAddress] = useState('')
  const [sActive, setSActive] = useState(true)

  const [bName, setBName] = useState('')
  const [bAddress, setBAddress] = useState('')
  const [bCity, setBCity] = useState('')
  const [bPhone, setBPhone] = useState('')
  const [bManager, setBManager] = useState('')
  const [bActive, setBActive] = useState(true)

  const { data: stores = [] } = useQuery({
    queryKey: ['stores'],
    queryFn: storesApi.list,
    enabled: !!storeId,
  })

  const store = stores.find(s => s.id === storeId) ?? null

  const { data: branches = [], isLoading } = useQuery({
    queryKey: ['branches', storeId],
    queryFn: () => storesApi.branches(storeId),
    enabled: !!storeId,
  })

  function openStoreEdit() {
    if (!store) return
    setSName(store.name)
    setSOwner(store.owner_name)
    setSEmail(store.email)
    setSPhone(store.phone)
    setSAddress(store.address)
    setSActive(store.is_active !== false)
    setStoreModal(true)
  }

  function openBranchCreate() {
    setEditingBranch(null)
    setBName('')
    setBAddress('')
    setBCity('')
    setBPhone('')
    setBManager('')
    setBActive(true)
    setBranchModal('create')
  }

  function openBranchEdit(b: Branch) {
    setEditingBranch(b)
    setBName(b.name)
    setBAddress(b.address)
    setBCity(b.city)
    setBPhone(b.phone)
    setBManager(b.manager_name)
    setBActive(b.is_active !== false)
    setBranchModal('edit')
  }

  const updateStoreMut = useMutation({
    mutationFn: (dto: StoreUpdateDTO) => orgApi.updateStore(storeId, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stores'] })
      setStoreModal(false)
      toast.success('Store updated')
    },
    onError: () => toast.error('Could not update store'),
  })

  const createBranchMut = useMutation({
    mutationFn: (dto: BranchCreateDTO) => orgApi.createBranch(storeId, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['branches'] })
      setBranchModal(null)
      toast.success('Branch created')
    },
    onError: () => toast.error('Could not create branch'),
  })

  const updateBranchMut = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: BranchUpdateDTO }) => orgApi.updateBranch(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['branches'] })
      setBranchModal(null)
      toast.success('Branch updated')
    },
    onError: () => toast.error('Could not update branch'),
  })

  function submitStore(e: FormEvent) {
    e.preventDefault()
    updateStoreMut.mutate({
      name: sName,
      owner_name: sOwner,
      email: sEmail,
      phone: sPhone,
      address: sAddress,
      is_active: sActive,
    })
  }

  function submitBranch(e: FormEvent) {
    e.preventDefault()
    if (branchModal === 'create') {
      createBranchMut.mutate({
        name: bName,
        address: bAddress,
        city: bCity,
        phone: bPhone,
        manager_name: bManager,
      })
      return
    }
    if (editingBranch) {
      updateBranchMut.mutate({
        id: editingBranch.id,
        dto: {
          name: bName,
          address: bAddress,
          city: bCity,
          phone: bPhone,
          manager_name: bManager,
          is_active: bActive,
        },
      })
    }
  }

  if (!storeId) {
    return (
      <div className="p-8">
        <p className="text-ink-500 text-sm">No store assigned to your account.</p>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="font-display font-bold text-2xl text-ink-900 flex items-center gap-2 mb-1">
        <Building2 size={26} className="text-amber-500" />
        Organization
      </h1>
      <p className="text-ink-500 text-sm mb-8">Manage your store and branches (admin only).</p>

      {store && (
        <div className="card p-5 mb-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-ink-400 uppercase tracking-wide mb-1">Store</p>
              <p className="font-display font-semibold text-lg text-ink-900">{store.name}</p>
              <p className="text-sm text-ink-600 mt-1">{store.address}</p>
              <p className="text-xs text-ink-400 mt-2">{store.owner_name} · {store.email}</p>
              {store.is_active === false && (
                <span className="inline-block mt-2 text-xs text-rose-600 font-medium">Inactive</span>
              )}
            </div>
            <button type="button" onClick={openStoreEdit} className="btn-secondary text-xs shrink-0">
              <Pencil size={14} /> Edit store
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display font-semibold text-ink-900">Branches</h2>
        <button type="button" onClick={openBranchCreate} className="btn-primary text-sm">
          <Plus size={16} /> Add branch
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={24} className="animate-spin text-ink-300" />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-100 bg-ink-50/80 text-left text-ink-500 text-xs uppercase">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">City</th>
                <th className="px-4 py-3 font-medium">Manager</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {branches.map(b => (
                <tr key={b.id} className="border-b border-ink-50">
                  <td className="px-4 py-3 font-medium text-ink-900">{b.name}</td>
                  <td className="px-4 py-3 text-ink-600">{b.city}</td>
                  <td className="px-4 py-3 text-ink-600">{b.manager_name}</td>
                  <td className="px-4 py-3">
                    {b.is_active === false ? (
                      <span className="text-rose-600 text-xs">Inactive</span>
                    ) : (
                      <span className="text-emerald-600 text-xs">Active</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openBranchEdit(b)}
                      className="text-xs font-medium text-amber-600 hover:text-amber-700"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {branches.length === 0 && (
            <p className="text-center text-ink-400 text-sm py-10">No branches yet.</p>
          )}
        </div>
      )}

      {storeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-ink-100">
            <div className="flex items-center justify-between px-5 py-4 border-b border-ink-100">
              <h3 className="font-display font-semibold">Edit store</h3>
              <button type="button" onClick={() => setStoreModal(false)} className="p-1 rounded-lg hover:bg-ink-100">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submitStore} className="p-5 space-y-3">
              <div>
                <label className="label">Name</label>
                <input className="input" value={sName} onChange={e => setSName(e.target.value)} required />
              </div>
              <div>
                <label className="label">Owner</label>
                <input className="input" value={sOwner} onChange={e => setSOwner(e.target.value)} required />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={sEmail} onChange={e => setSEmail(e.target.value)} required />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input" value={sPhone} onChange={e => setSPhone(e.target.value)} required />
              </div>
              <div>
                <label className="label">Address</label>
                <input className="input" value={sAddress} onChange={e => setSAddress(e.target.value)} required />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={sActive} onChange={e => setSActive(e.target.checked)} />
                Store active
              </label>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setStoreModal(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={updateStoreMut.isPending} className="btn-primary flex-1 justify-center">
                  {updateStoreMut.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {branchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-ink-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-ink-100">
              <h3 className="font-display font-semibold">
                {branchModal === 'create' ? 'Add branch' : 'Edit branch'}
              </h3>
              <button type="button" onClick={() => setBranchModal(null)} className="p-1 rounded-lg hover:bg-ink-100">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submitBranch} className="p-5 space-y-3">
              <div>
                <label className="label">Name</label>
                <input className="input" value={bName} onChange={e => setBName(e.target.value)} required />
              </div>
              <div>
                <label className="label">Address</label>
                <input className="input" value={bAddress} onChange={e => setBAddress(e.target.value)} required />
              </div>
              <div>
                <label className="label">City</label>
                <input className="input" value={bCity} onChange={e => setBCity(e.target.value)} required />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input" value={bPhone} onChange={e => setBPhone(e.target.value)} required />
              </div>
              <div>
                <label className="label">Manager name</label>
                <input className="input" value={bManager} onChange={e => setBManager(e.target.value)} required />
              </div>
              {branchModal === 'edit' && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={bActive} onChange={e => setBActive(e.target.checked)} />
                  Branch active
                </label>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setBranchModal(null)} className="btn-secondary flex-1">Cancel</button>
                <button
                  type="submit"
                  disabled={createBranchMut.isPending || updateBranchMut.isPending}
                  className="btn-primary flex-1 justify-center"
                >
                  {(createBranchMut.isPending || updateBranchMut.isPending) ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : branchModal === 'create' ? (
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
