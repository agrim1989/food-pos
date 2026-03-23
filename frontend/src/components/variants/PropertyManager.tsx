import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Check, X, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { variantsApi } from '@/services/api'
import type { VariantProperty } from '@/types'

interface Props {
  variantId: string
  properties: VariantProperty[]
}

interface EditState {
  key: string
  value: string
}

export default function PropertyManager({ variantId, properties }: Props) {
  const qc = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [newProp, setNewProp] = useState<EditState>({ key: '', value: '' })
  const [editVal, setEditVal] = useState('')

  const invalidate = () => qc.invalidateQueries({ queryKey: ['variants'] })

  const addMut = useMutation({
    mutationFn: () => variantsApi.addProperty(variantId, { key: newProp.key.trim(), value: newProp.value.trim() }),
    onSuccess: () => { invalidate(); setAdding(false); setNewProp({ key: '', value: '' }); toast.success('Property added') },
    onError: () => toast.error('Failed to add property'),
  })

  const modifyMut = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      variantsApi.modifyProperty(variantId, key, value),
    onSuccess: () => { invalidate(); setEditingKey(null); toast.success('Property updated') },
    onError: () => toast.error('Failed to update property'),
  })

  const removeMut = useMutation({
    mutationFn: (key: string) => variantsApi.removeProperty(variantId, key),
    onSuccess: () => { invalidate(); toast.success('Property removed') },
    onError: () => toast.error('Failed to remove property'),
  })

  return (
    <div className="mt-3 pt-3 border-t border-ink-100">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-medium text-ink-400 uppercase tracking-wide">Properties</p>
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-1 text-xs text-amber-600 hover:text-amber-700 font-medium transition-colors"
        >
          <Plus size={12} /> Add
        </button>
      </div>

      <div className="space-y-1.5">
        {properties.map(p => (
          <div key={p.key} className="flex items-center gap-2 group">
            {editingKey === p.key ? (
              <>
                <span className="text-xs font-mono text-ink-500 w-24 shrink-0">{p.key}</span>
                <input
                  autoFocus
                  className="input py-1 text-xs flex-1"
                  value={editVal}
                  onChange={e => setEditVal(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') modifyMut.mutate({ key: p.key, value: editVal })
                    if (e.key === 'Escape') setEditingKey(null)
                  }}
                />
                <button
                  onClick={() => modifyMut.mutate({ key: p.key, value: editVal })}
                  disabled={modifyMut.isPending}
                  className="p-1 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                >
                  {modifyMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                </button>
                <button
                  onClick={() => setEditingKey(null)}
                  className="p-1 rounded-lg bg-ink-100 text-ink-400 hover:bg-ink-200 transition-colors"
                >
                  <X size={12} />
                </button>
              </>
            ) : (
              <>
                <span className="text-xs font-mono text-ink-400 w-24 shrink-0 truncate">{p.key}</span>
                <span className="text-xs px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full flex-1 truncate">
                  {p.value}
                </span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => { setEditingKey(p.key); setEditVal(p.value) }}
                    className="p-1 rounded-lg hover:bg-amber-50 text-ink-300 hover:text-amber-600 transition-colors"
                  >
                    <Pencil size={11} />
                  </button>
                  <button
                    onClick={() => { if (confirm(`Remove "${p.key}"?`)) removeMut.mutate(p.key) }}
                    disabled={removeMut.isPending}
                    className="p-1 rounded-lg hover:bg-rose-50 text-ink-300 hover:text-rose-500 transition-colors"
                  >
                    {removeMut.isPending ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                  </button>
                </div>
              </>
            )}
          </div>
        ))}

        {properties.length === 0 && !adding && (
          <p className="text-xs text-ink-300 italic">No properties yet</p>
        )}

        {/* Add new property row */}
        {adding && (
          <div className="flex items-center gap-2 mt-2">
            <input
              autoFocus
              className="input py-1 text-xs w-24"
              placeholder="Key"
              value={newProp.key}
              onChange={e => setNewProp(p => ({ ...p, key: e.target.value }))}
            />
            <input
              className="input py-1 text-xs flex-1"
              placeholder="Value"
              value={newProp.value}
              onChange={e => setNewProp(p => ({ ...p, value: e.target.value }))}
              onKeyDown={e => {
                if (e.key === 'Enter' && newProp.key && newProp.value) addMut.mutate()
                if (e.key === 'Escape') { setAdding(false); setNewProp({ key: '', value: '' }) }
              }}
            />
            <button
              onClick={() => addMut.mutate()}
              disabled={!newProp.key || !newProp.value || addMut.isPending}
              className="p-1 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 disabled:opacity-40 transition-colors"
            >
              {addMut.isPending ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
            </button>
            <button
              onClick={() => { setAdding(false); setNewProp({ key: '', value: '' }) }}
              className="p-1 rounded-lg bg-ink-100 text-ink-400 hover:bg-ink-200 transition-colors"
            >
              <X size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
