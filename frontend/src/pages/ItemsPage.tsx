import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus, Search, Pencil, Trash2, ArrowRight, Package, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { itemsApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { Item, CreateItemDTO, UpdateItemDTO } from '@/types'
import ItemFormModal from '@/components/items/ItemFormModal'

export default function ItemsPage() {
  const qc = useQueryClient()
  const { activeBranch } = useAuthStore()
  const branchId = activeBranch?.id ?? ''

  const [search, setSearch]     = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState<Item | null>(null)

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['items', branchId],
    queryFn:  () => itemsApi.list(branchId),
    enabled:  !!branchId,
  })

  const createMut = useMutation({
    mutationFn: (dto: CreateItemDTO) => itemsApi.create(dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['items'] }); setShowForm(false); toast.success('Item created') },
    onError:   () => toast.error('Failed to create item'),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateItemDTO }) => itemsApi.update(id, dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['items'] }); setEditing(null); toast.success('Item updated') },
    onError:   () => toast.error('Failed to update item'),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => itemsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['items'] }); toast.success('Item deleted') },
    onError:   () => toast.error('Failed to delete item'),
  })

  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.category.toLowerCase().includes(search.toLowerCase()) ||
    i.brand.toLowerCase().includes(search.toLowerCase())
  )

  // Group by category for display
  const categories = [...new Set(filtered.map(i => i.category))]

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display font-bold text-2xl text-ink-900">Items</h1>
          <p className="text-ink-500 text-sm mt-0.5">
            {items.length} items · {new Set(items.map(i => i.category)).size} categories
            {activeBranch ? ` · ${activeBranch.name} branch` : ''}
          </p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary" disabled={!branchId}>
          <Plus size={16} /> New Item
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
        <input className="input pl-9" placeholder="Search by name, brand or category…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Category tabs */}
      {categories.length > 0 && (
        <div className="flex gap-2 mb-5 flex-wrap">
          <button onClick={() => setSearch('')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${!search ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-500 hover:bg-ink-200'}`}>
            All ({items.length})
          </button>
          {[...new Set(items.map(i => i.category))].map(cat => (
            <button key={cat} onClick={() => setSearch(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${search === cat ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-500 hover:bg-ink-200'}`}>
              {cat} ({items.filter(i => i.category === cat).length})
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-ink-300" /></div>
      ) : (
        <div className="card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-ink-300">
              <Package size={40} className="mb-3" />
              <p className="font-medium text-sm">No items found</p>
              <p className="text-xs mt-1">{search ? 'Try a different search' : 'Create your first item above'}</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-100 bg-ink-50 text-left">
                  <th className="px-5 py-3 font-medium text-xs text-ink-400 uppercase tracking-wide">Name</th>
                  <th className="px-5 py-3 font-medium text-xs text-ink-400 uppercase tracking-wide">Brand</th>
                  <th className="px-5 py-3 font-medium text-xs text-ink-400 uppercase tracking-wide">Category</th>
                  <th className="px-5 py-3 font-medium text-xs text-ink-400 uppercase tracking-wide">Barcode</th>
                  <th className="px-5 py-3 font-medium text-xs text-ink-400 uppercase tracking-wide w-24"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(item => (
                  <tr key={item.id} className="border-b border-ink-50 hover:bg-ink-50/60 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink-900">{item.name}</p>
                    </td>
                    <td className="px-5 py-3.5 text-ink-500">{item.brand}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full text-xs font-medium">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-ink-400">{item.product_code}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1 justify-end">
                        <button onClick={() => setEditing(item)}
                          className="p-1.5 rounded-lg hover:bg-amber-50 hover:text-amber-600 text-ink-300 transition-colors">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => { if (confirm(`Delete "${item.name}"?`)) deleteMut.mutate(item.id) }}
                          className="p-1.5 rounded-lg hover:bg-rose-50 hover:text-rose-500 text-ink-300 transition-colors">
                          <Trash2 size={14} />
                        </button>
                        <Link to={`/items/${item.id}`}
                          className="p-1.5 rounded-lg hover:bg-sky-50 hover:text-sky-500 text-ink-300 transition-colors">
                          <ArrowRight size={14} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {showForm && (
        <ItemFormModal branchId={branchId}
          onClose={() => setShowForm(false)}
          onSubmit={dto => createMut.mutate(dto as CreateItemDTO)}
          loading={createMut.isPending} />
      )}
      {editing && (
        <ItemFormModal branchId={branchId} item={editing}
          onClose={() => setEditing(null)}
          onSubmit={dto => updateMut.mutate({ id: editing.id, dto: dto as UpdateItemDTO })}
          loading={updateMut.isPending} />
      )}
    </div>
  )
}
