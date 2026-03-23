import { useState, FormEvent } from 'react'
import { X, Loader2, Plus, Trash2 } from 'lucide-react'
import type { Variant, CreateVariantDTO, UpdateVariantDTO, VariantProperty } from '@/types'

interface Props {
  itemId: string
  branchId: string
  variant?: Variant
  onClose: () => void
  onSubmit: (dto: CreateVariantDTO | UpdateVariantDTO) => void
  loading: boolean
}

export default function VariantFormModal({ branchId, variant, onClose, onSubmit, loading }: Props) {
  const [form, setForm] = useState({
    variant_name:  variant?.variant_name  ?? '',
    selling_price: variant?.selling_price ?? 0,
    cost_price:    variant?.cost_price    ?? 0,
    quantity:      variant?.quantity      ?? 0,
  })
  const [props, setProps] = useState<VariantProperty[]>(variant?.properties ?? [])

  function setF(field: string, value: string | number) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function addProp() { setProps(p => [...p, { key: '', value: '' }]) }
  function removeProp(i: number) { setProps(p => p.filter((_, idx) => idx !== i)) }
  function setProp(i: number, field: 'key' | 'value', val: string) {
    setProps(p => p.map((item, idx) => idx === i ? { ...item, [field]: val } : item))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (variant) {
      onSubmit({ ...form } as UpdateVariantDTO)
    } else {
      onSubmit({ ...form, properties: props, branch_id: branchId } as CreateVariantDTO)
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-ink-900/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col animate-slide-up">
          <div className="flex items-center justify-between px-6 py-4 border-b border-ink-100">
            <h2 className="font-display font-semibold text-ink-900">
              {variant ? 'Edit Variant' : 'New Variant'}
            </h2>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-ink-100 text-ink-400">
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
            <div>
              <label className="label">Variant Name</label>
              <input className="input" placeholder="Large" value={form.variant_name}
                onChange={e => setF('variant_name', e.target.value)} required />
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Selling Price', field: 'selling_price', placeholder: '0.00' },
                { label: 'Cost Price',    field: 'cost_price',    placeholder: '0.00' },
                { label: 'Quantity',      field: 'quantity',      placeholder: '0'    },
              ].map(({ label, field, placeholder }) => (
                <div key={field}>
                  <label className="label">{label}</label>
                  <input
                    type="number" className="input" placeholder={placeholder}
                    min="0" step={field === 'quantity' ? 1 : 0.01}
                    value={(form as unknown as Record<string, number>)[field]}
                    onChange={e => setF(field, parseFloat(e.target.value) || 0)}
                    required
                  />
                </div>
              ))}
            </div>

            {/* Properties — only on create */}
            {!variant && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label">Properties</label>
                  <button type="button" onClick={addProp} className="text-xs text-amber-600 hover:text-amber-700 flex items-center gap-1">
                    <Plus size={12} /> Add
                  </button>
                </div>
                <div className="space-y-2">
                  {props.map((p, i) => (
                    <div key={i} className="flex gap-2">
                      <input className="input" placeholder="Key (e.g. Size)" value={p.key}
                        onChange={e => setProp(i, 'key', e.target.value)} />
                      <input className="input" placeholder="Value (e.g. Large)" value={p.value}
                        onChange={e => setProp(i, 'value', e.target.value)} />
                      <button type="button" onClick={() => removeProp(i)}
                        className="p-2 rounded-xl hover:bg-rose-50 text-ink-300 hover:text-rose-500 transition-colors shrink-0">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
              <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
                {loading && <Loader2 size={14} className="animate-spin" />}
                {variant ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
