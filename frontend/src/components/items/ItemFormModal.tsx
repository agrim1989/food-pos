import { useState, FormEvent } from 'react'
import { X, Loader2 } from 'lucide-react'
import type { Item, CreateItemDTO, UpdateItemDTO } from '@/types'

interface Props {
  branchId: string
  item?: Item
  onClose: () => void
  onSubmit: (dto: CreateItemDTO | UpdateItemDTO) => void
  loading: boolean
}

export default function ItemFormModal({ branchId, item, onClose, onSubmit, loading }: Props) {
  const [form, setForm] = useState({
    name:         item?.name         ?? '',
    brand:        item?.brand        ?? 'Burger Republic',
    category:     item?.category     ?? '',
    product_code: item?.product_code ?? '',
  })

  const CATEGORIES = ['Burgers', 'Sides', 'Beverages', 'Desserts', 'Combos', 'Other']

  function set(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (item) {
      onSubmit(form as UpdateItemDTO)
    } else {
      onSubmit({ ...form, branch_id: branchId } as CreateItemDTO)
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-ink-900/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md animate-slide-up">
          <div className="flex items-center justify-between px-6 py-4 border-b border-ink-100">
            <h2 className="font-display font-semibold text-ink-900">
              {item ? 'Edit Item' : 'New Item'}
            </h2>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-ink-100 text-ink-400">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="label">Name</label>
              <input className="input" placeholder="Chicken Burger"
                value={form.name} onChange={e => set('name', e.target.value)} required />
            </div>
            <div>
              <label className="label">Brand</label>
              <input className="input" placeholder="Burger Republic"
                value={form.brand} onChange={e => set('brand', e.target.value)} required />
            </div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category}
                onChange={e => set('category', e.target.value)} required>
                <option value="">Select category…</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Barcode / Product Code</label>
              <input className="input font-mono" placeholder="BR-CB-001"
                value={form.product_code} onChange={e => set('product_code', e.target.value)} required />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
              <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
                {loading && <Loader2 size={14} className="animate-spin" />}
                {item ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
