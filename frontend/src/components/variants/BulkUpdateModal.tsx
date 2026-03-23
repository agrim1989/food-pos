import { useState, FormEvent } from 'react'
import { X, Loader2 } from 'lucide-react'
import type { Variant, UpdateVariantDTO } from '@/types'

interface Props {
  variants: Variant[]
  onClose: () => void
  onSubmit: (updates: { variant_id: string; updates: UpdateVariantDTO }[]) => void
  loading: boolean
}

export default function BulkUpdateModal({ variants, onClose, onSubmit, loading }: Props) {
  // Track per-variant overrides. Empty = no override (won't be sent)
  const [overrides, setOverrides] = useState<Record<string, Partial<UpdateVariantDTO>>>(() =>
    Object.fromEntries(variants.map(v => [v.id, {}]))
  )
  const [field, setField] = useState<keyof UpdateVariantDTO>('selling_price')
  const [globalVal, setGlobalVal] = useState('')

  function applyGlobal() {
    const num = parseFloat(globalVal)
    if (isNaN(num)) return
    setOverrides(prev => {
      const next = { ...prev }
      variants.forEach(v => { next[v.id] = { ...next[v.id], [field]: num } })
      return next
    })
  }

  function setVariantField(variantId: string, f: keyof UpdateVariantDTO, val: string) {
    const num = parseFloat(val)
    setOverrides(prev => ({
      ...prev,
      [variantId]: { ...prev[variantId], [f]: isNaN(num) ? undefined : num },
    }))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const updates = variants
      .map(v => ({ variant_id: v.id, updates: overrides[v.id] ?? {} }))
      .filter(u => Object.keys(u.updates).length > 0)
    if (updates.length === 0) { onClose(); return }
    onSubmit(updates)
  }

  const FIELDS: { key: keyof UpdateVariantDTO; label: string }[] = [
    { key: 'selling_price', label: 'Selling Price' },
    { key: 'cost_price',    label: 'Cost Price'    },
    { key: 'quantity',      label: 'Quantity'      },
  ]

  return (
    <>
      <div className="fixed inset-0 bg-ink-900/40 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-slide-up">
          <div className="flex items-center justify-between px-6 py-4 border-b border-ink-100">
            <div>
              <h2 className="font-display font-semibold text-ink-900">Bulk Update Variants</h2>
              <p className="text-xs text-ink-400 mt-0.5">{variants.length} variants · All changes are audited</p>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-ink-100 text-ink-400"><X size={16} /></button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 space-y-5">
            {/* Global apply */}
            <div className="flex gap-2 items-end p-4 bg-amber-50 rounded-xl border border-amber-100">
              <div className="flex-1">
                <label className="label">Apply to all</label>
                <div className="flex gap-2">
                  <select className="input w-40" value={field} onChange={e => setField(e.target.value as keyof UpdateVariantDTO)}>
                    {FIELDS.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                  <input className="input flex-1" type="number" step="0.01" min="0"
                    placeholder="Value" value={globalVal} onChange={e => setGlobalVal(e.target.value)} />
                </div>
              </div>
              <button type="button" onClick={applyGlobal} className="btn-amber shrink-0">Apply All</button>
            </div>

            {/* Per-variant table */}
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left">
                    <th className="px-4 py-2.5 text-xs text-ink-400 font-medium uppercase tracking-wide">Variant</th>
                    {FIELDS.map(f => (
                      <th key={f.key} className="px-4 py-2.5 text-xs text-ink-400 font-medium uppercase tracking-wide">{f.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {variants.map(v => (
                    <tr key={v.id} className="border-b border-ink-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-900">{v.variant_name}</p>
                        <p className="text-xs text-ink-400">
                          ₹{v.selling_price} · Qty {v.quantity}
                        </p>
                      </td>
                      {FIELDS.map(f => (
                        <td key={f.key} className="px-4 py-3">
                          <input
                            type="number" step="0.01" min="0"
                            className="input text-xs py-1.5"
                            placeholder={String((v as unknown as Record<string, unknown>)[f.key])}
                            value={(overrides[v.id]?.[f.key] as number | undefined) ?? ''}
                            onChange={e => setVariantField(v.id, f.key, e.target.value)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
              <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
                {loading && <Loader2 size={14} className="animate-spin" />}
                Apply Updates
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}
