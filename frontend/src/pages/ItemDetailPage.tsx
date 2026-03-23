import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, Pencil, Trash2, Tag, History, Loader2, Package2, TrendingUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { itemsApi, variantsApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { Variant, CreateVariantDTO, UpdateVariantDTO } from '@/types'
import VariantFormModal from '@/components/variants/VariantFormModal'
import BulkUpdateModal from '@/components/variants/BulkUpdateModal'
import PropertyManager from '@/components/variants/PropertyManager'
import AuditHistoryDrawer from '@/components/audit/AuditHistoryDrawer'

export default function ItemDetailPage() {
  const { itemId } = useParams<{ itemId: string }>()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { activeBranch } = useAuthStore()

  const [showVariantForm, setShowVariantForm] = useState(false)
  const [editingVariant, setEditingVariant]   = useState<Variant | null>(null)
  const [showBulk, setShowBulk]               = useState(false)
  const [showHistory, setShowHistory]         = useState(false)

  const { data: item, isLoading: itemLoading } = useQuery({
    queryKey: ['item', itemId],
    queryFn:  () => itemsApi.get(itemId!),
    enabled:  !!itemId,
  })

  const { data: variants = [], isLoading: varLoading } = useQuery({
    queryKey: ['variants', itemId],
    queryFn:  () => variantsApi.list(itemId!),
    enabled:  !!itemId,
  })

  const createVar = useMutation({
    mutationFn: (dto: CreateVariantDTO) => variantsApi.create(itemId!, dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['variants'] }); setShowVariantForm(false); toast.success('Variant created') },
    onError:   () => toast.error('Failed to create variant'),
  })

  const updateVar = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateVariantDTO }) => variantsApi.update(id, dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['variants'] }); setEditingVariant(null); toast.success('Variant updated') },
    onError:   () => toast.error('Failed to update variant'),
  })

  const deleteVar = useMutation({
    mutationFn: (id: string) => variantsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['variants'] }); toast.success('Variant deleted') },
    onError:   () => toast.error('Failed to delete variant'),
  })

  const bulkMut = useMutation({
    mutationFn: (updates: { variant_id: string; updates: UpdateVariantDTO }[]) =>
      variantsApi.bulkUpdate(itemId!, updates),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['variants'] }); setShowBulk(false); toast.success(`${variants.length} variants updated`) },
    onError:   () => toast.error('Bulk update failed'),
  })

  if (itemLoading) return (
    <div className="flex justify-center py-24">
      <Loader2 size={24} className="animate-spin text-ink-300" />
    </div>
  )
  if (!item) return <div className="p-8 text-ink-500">Item not found.</div>

  const avgMargin = variants.length
    ? (variants.reduce((s, v) => s + ((v.selling_price - v.cost_price) / v.cost_price) * 100, 0) / variants.length).toFixed(1)
    : null

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <button
        onClick={() => navigate('/items')}
        className="flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-700 mb-6 transition-colors"
      >
        <ArrowLeft size={15} /> Back to Items
      </button>

      {/* Item header */}
      <div className="card p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-display font-bold text-2xl text-ink-900">{item.name}</h1>
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <span className="text-sm text-ink-500">{item.brand}</span>
              <span className="w-1 h-1 bg-ink-300 rounded-full" />
              <span className="px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full text-xs font-medium">
                {item.category}
              </span>
              <span className="w-1 h-1 bg-ink-300 rounded-full" />
              <span className="font-mono text-xs text-ink-400">{item.product_code}</span>
              {activeBranch && (
                <>
                  <span className="w-1 h-1 bg-ink-300 rounded-full" />
                  <span className="text-xs text-ink-400">{activeBranch.name}</span>
                </>
              )}
            </div>
          </div>
          <button
            onClick={() => setShowHistory(true)}
            className="btn-secondary text-xs shrink-0"
          >
            <History size={14} /> Audit History
          </button>
        </div>

        {/* Quick stats */}
        {variants.length > 0 && (
          <div className="flex gap-6 mt-5 pt-4 border-t border-ink-100">
            <div>
              <p className="text-xs text-ink-400">Variants</p>
              <p className="font-display font-bold text-lg text-ink-900">{variants.length}</p>
            </div>
            <div>
              <p className="text-xs text-ink-400">Total Stock</p>
              <p className="font-display font-bold text-lg text-ink-900">
                {variants.reduce((s, v) => s + v.quantity, 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-400">Price Range</p>
              <p className="font-display font-bold text-lg text-emerald-600">
                ₹{Math.min(...variants.map(v => v.selling_price))} – ₹{Math.max(...variants.map(v => v.selling_price))}
              </p>
            </div>
            {avgMargin && (
              <div>
                <p className="text-xs text-ink-400">Avg Margin</p>
                <p className="font-display font-bold text-lg text-sky-600 flex items-center gap-1">
                  <TrendingUp size={14} />{avgMargin}%
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Variants section */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-display font-semibold text-lg text-ink-900">Variants</h2>
          <p className="text-xs text-ink-400 mt-0.5">
            {variants.length} variant{variants.length !== 1 ? 's' : ''} · Properties tracked per variant
          </p>
        </div>
        <div className="flex gap-2">
          {variants.length > 1 && (
            <button onClick={() => setShowBulk(true)} className="btn-secondary text-xs">
              <Tag size={14} /> Bulk Update
            </button>
          )}
          <button onClick={() => setShowVariantForm(true)} className="btn-primary text-xs">
            <Plus size={14} /> Add Variant
          </button>
        </div>
      </div>

      {varLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 size={20} className="animate-spin text-ink-300" />
        </div>
      ) : variants.length === 0 ? (
        <div className="card flex flex-col items-center py-14 text-ink-300">
          <Package2 size={36} className="mb-3" />
          <p className="text-sm font-medium">No variants yet</p>
          <p className="text-xs mt-1">Add your first variant to track pricing and stock</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {variants.map(v => (
            <div key={v.id} className="card p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  {/* Variant name */}
                  <h3 className="font-semibold text-ink-900 mb-3">{v.variant_name}</h3>

                  {/* Pricing grid */}
                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <p className="text-[10px] text-ink-400 uppercase tracking-wide">Selling</p>
                      <p className="font-bold text-emerald-600 text-lg">₹{v.selling_price.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-ink-400 uppercase tracking-wide">Cost</p>
                      <p className="font-semibold text-ink-700 text-lg">₹{v.cost_price.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-ink-400 uppercase tracking-wide">Stock</p>
                      <p className={`font-semibold text-lg ${v.quantity < 10 ? 'text-rose-500' : 'text-ink-700'}`}>
                        {v.quantity}
                        {v.quantity < 10 && <span className="text-[10px] ml-1 text-rose-400">low</span>}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-ink-400 uppercase tracking-wide">Margin</p>
                      <p className="font-semibold text-sky-600 text-lg">
                        {(((v.selling_price - v.cost_price) / v.cost_price) * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {/* Properties — inline add/edit/remove */}
                  <PropertyManager variantId={v.id} properties={v.properties} />
                </div>

                {/* Actions */}
                <div className="flex gap-1 ml-4 shrink-0">
                  <button
                    onClick={() => setEditingVariant(v)}
                    className="p-2 rounded-xl hover:bg-amber-50 hover:text-amber-600 text-ink-300 transition-colors"
                    title="Edit variant"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => { if (confirm(`Delete "${v.variant_name}"?`)) deleteVar.mutate(v.id) }}
                    className="p-2 rounded-xl hover:bg-rose-50 hover:text-rose-500 text-ink-300 transition-colors"
                    title="Delete variant"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {showVariantForm && (
        <VariantFormModal
          itemId={itemId!}
          branchId={item.branch_id}
          onClose={() => setShowVariantForm(false)}
          onSubmit={dto => createVar.mutate(dto as CreateVariantDTO)}
          loading={createVar.isPending}
        />
      )}
      {editingVariant && (
        <VariantFormModal
          itemId={itemId!}
          branchId={item.branch_id}
          variant={editingVariant}
          onClose={() => setEditingVariant(null)}
          onSubmit={dto => updateVar.mutate({ id: editingVariant.id, dto: dto as UpdateVariantDTO })}
          loading={updateVar.isPending}
        />
      )}
      {showBulk && (
        <BulkUpdateModal
          variants={variants}
          onClose={() => setShowBulk(false)}
          onSubmit={updates => bulkMut.mutate(updates)}
          loading={bulkMut.isPending}
        />
      )}
      {showHistory && (
        <AuditHistoryDrawer
          entityId={itemId!}
          title={`Audit: ${item.name}`}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  )
}
