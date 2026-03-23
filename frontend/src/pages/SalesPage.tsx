import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { 
  Search, 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  CreditCard, 
  Banknote, 
  QrCode,
  Package,
  History,
  CheckCircle2
} from 'lucide-react'
import { itemsApi, variantsApi, salesApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { Item, Variant, SaleItem, SaleCreateDTO } from '@/types'
import toast from 'react-hot-toast'
import clsx from 'clsx'

interface CartItem extends SaleItem {
  id: string; // combination of item_id and variant_id
}

export default function SalesPage() {
  const { activeBranch } = useAuthStore()
  const qc = useQueryClient()
  
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [cart, setCart] = useState<CartItem[]>([])
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi'>('cash')
  const [customerName, setCustomerName] = useState('')

  // 1. Fetch all items for this branch
  const { data: items = [], isLoading: itemsLoading } = useQuery({
    queryKey: ['items', activeBranch?.id],
    queryFn: () => itemsApi.list(activeBranch!.id),
    enabled: !!activeBranch?.id,
  })

  // 2. Fetch variants for items (we'll fetch them on demand or just all of them)
  // For a simple POS, we'll fetch all variants for all items in the branch
  // But our API doesn't have "list all variants for branch" yet?
  // Actually, we can just fetch items and then the variants for the visible ones.
  // Or add an API for all variants.
  // For now, let's assume we can fetch variants for an item.
  // We'll use a little hack: fetch all items, and when one is clicked, fetch its variants.
  
  const [selectedItemForVariants, setSelectedItemForVariants] = useState<Item | null>(null)
  const { data: itemVariants = [], isLoading: variantsLoading } = useQuery({
    queryKey: ['variants', selectedItemForVariants?.id],
    queryFn: () => variantsApi.list(selectedItemForVariants!.id),
    enabled: !!selectedItemForVariants?.id,
  })

  // Filter items
  const categories = useMemo(() => {
    const cats = new Set(items.map(i => i.category))
    return Array.from(cats).sort()
  }, [items])

  const filteredItems = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
    const matchesCategory = selectedCategory ? item.category === selectedCategory : true
    return matchesSearch && matchesCategory
  })

  // Cart operations
  const addToCart = (item: Item, variant: Variant) => {
    const cartId = `${item.id}-${variant.id}`
    setCart(prev => {
      const existing = prev.find(i => i.id === cartId)
      if (existing) {
        return prev.map(i => i.id === cartId ? { ...i, quantity: i.quantity + 1, total_price: (i.quantity + 1) * i.unit_price } : i)
      }
      return [...prev, {
        id: cartId,
        item_id: item.id,
        item_name: item.name,
        item_category: item.category,
        variant_id: variant.id,
        variant_name: variant.variant_name,
        quantity: 1,
        unit_price: variant.selling_price,
        total_price: variant.selling_price
      }]
    })
    setSelectedItemForVariants(null)
    toast.success(`Added ${item.name} to cart`)
  }

  const removeFromCart = (cartId: string) => {
    setCart(prev => prev.filter(i => i.id !== cartId))
  }

  const updateQuantity = (cartId: string, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.id === cartId) {
        const newQty = Math.max(1, i.quantity + delta)
        return { ...i, quantity: newQty, total_price: newQty * i.unit_price }
      }
      return i
    }))
  }

  const subtotal = cart.reduce((acc, i) => acc + i.total_price, 0)
  const tax = subtotal * 0.05 // 5% GST example
  const total = subtotal + tax

  // Sale mutation
  const createSale = useMutation({
    mutationFn: (dto: SaleCreateDTO) => salesApi.create(dto),
    onSuccess: () => {
      toast.success('Sale completed successfully!', {
        icon: '💰',
        duration: 3000
      })
      setCart([])
      setCustomerName('')
      qc.invalidateQueries({ queryKey: ['sales'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: () => {
      toast.error('Failed to complete sale')
    }
  })

  const handleCheckout = () => {
    if (cart.length === 0) return
    if (!activeBranch) return

    const dto: SaleCreateDTO = {
      branch_id: activeBranch.id,
      branch_name: activeBranch.name,
      items: cart.map(({ id, ...rest }) => rest), // remove internal id
      total_amount: total,
      payment_method: paymentMethod,
      customer_name: customerName || undefined
    }

    createSale.mutate(dto)
  }

  return (
    <div className="flex flex-col h-full bg-ink-50 lg:flex-row overflow-hidden">
      {/* Left Column: Item Browser */}
      <div className="flex-1 flex flex-col min-w-0 border-r border-ink-100 bg-white">
        {/* Header with search */}
        <div className="p-4 border-b border-ink-100 flex flex-col gap-4 sticky top-0 bg-white z-10 shadow-sm">
          <div className="flex items-center justify-between">
            <h1 className="font-display font-bold text-xl text-ink-900 tracking-tight">Food POS</h1>
            <div className="flex gap-2">
               {/* Quick filters would go here */}
            </div>
          </div>
          
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              placeholder="Search dishes, drinks, appetizers..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border-none bg-ink-50 text-sm focus:ring-2 focus:ring-amber-500 transition-all font-medium"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              onClick={() => setSelectedCategory(null)}
              className={clsx(
                "px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border",
                !selectedCategory ? "bg-amber-500 text-white border-amber-500 shadow-sm" : "bg-white text-ink-600 border-ink-100 hover:border-amber-200"
              )}
            >
              ALL ITEMS
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={clsx(
                  "px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border",
                  selectedCategory === cat ? "bg-amber-500 text-white border-amber-500 shadow-sm" : "bg-white text-ink-600 border-ink-100 hover:border-amber-200"
                )}
              >
                {cat.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Item Grid */}
        <div className="flex-1 p-4 lg:p-6 overflow-y-auto bg-ink-50/30">
          {itemsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 animate-pulse">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="aspect-square bg-white rounded-2xl border border-ink-100" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 bg-ink-100 rounded-full flex items-center justify-center mb-4">
                <Package size={24} className="text-ink-400" />
              </div>
              <h3 className="font-bold text-ink-900">No items found</h3>
              <p className="text-sm text-ink-500 max-w-xs">Try searching for something else or check your category filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
              {filteredItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => setSelectedItemForVariants(item)}
                  className="group flex flex-col bg-white rounded-2xl border border-ink-100 p-4 text-left transition-all hover:border-amber-500 hover:shadow-xl hover:-translate-y-1 active:scale-95 duration-200"
                >
                  <div className="w-full aspect-square bg-ink-50 rounded-xl mb-3 flex items-center justify-center overflow-hidden">
                    <Package size={32} className="text-ink-200 group-hover:text-amber-200 transition-colors" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-0.5">{item.category}</p>
                    <p className="font-bold text-ink-900 text-sm truncate">{item.name}</p>
                    <p className="text-[10px] text-ink-400 font-mono mt-1">Select options</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Checkout */}
      <div className="w-full lg:w-[400px] flex flex-col bg-white border-l border-ink-100 shadow-2xl z-20 h-screen overflow-hidden">
        {/* Cart Header */}
        <div className="p-4 border-b border-ink-100 flex items-center justify-between bg-ink-900 text-white">
          <div className="flex items-center gap-2">
            <ShoppingCart size={20} className="text-amber-500" />
            <h2 className="font-display font-bold text-lg leading-none">ORDER DETAILS</h2>
          </div>
          <span className="px-2 py-1 bg-amber-500 text-white rounded text-[10px] font-black uppercase">
            {cart.length} ITEMS
          </span>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10 opacity-30">
              <ShoppingCart size={48} className="mb-4" />
              <p className="text-sm font-bold uppercase tracking-widest text-ink-400">Your cart is empty</p>
              <p className="text-xs mt-1">Click an item to start an order</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="flex gap-3 p-3 bg-ink-50 rounded-xl border border-ink-100 group">
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-xs font-bold text-ink-900 truncate pr-2">{item.item_name}</p>
                    <button 
                      onClick={() => removeFromCart(item.id)}
                      className="text-ink-300 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <p className="text-[10px] text-ink-500 font-medium mb-2 uppercase tracking-tight">{item.variant_name}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 bg-white rounded-lg border border-ink-100 px-1 py-0.5 shadow-sm">
                      <button 
                        onClick={() => updateQuantity(item.id, -1)}
                        className="p-1 hover:bg-ink-100 rounded text-ink-600 active:bg-ink-200 transition-colors"
                      >
                        <Minus size={10} />
                      </button>
                      <span className="text-[10px] font-bold w-4 text-center">{item.quantity}</span>
                      <button 
                        onClick={() => updateQuantity(item.id, 1)}
                        className="p-1 hover:bg-ink-100 rounded text-ink-600 active:bg-ink-200 transition-colors"
                      >
                        <Plus size={10} />
                      </button>
                    </div>
                    <p className="text-xs font-black text-ink-900">₹{item.total_price.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Checkout Section */}
        <div className="bg-ink-50/80 p-6 space-y-4 border-t border-ink-100 backdrop-blur-md">
          {/* Payment Method Selector */}
          <div className="grid grid-cols-3 gap-2">
            <button
               onClick={() => setPaymentMethod('cash')}
               className={clsx(
                 "flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all",
                 paymentMethod === 'cash' ? "bg-emerald-500 text-white border-emerald-500 shadow-lg scale-105" : "bg-white text-ink-400 border-ink-100"
               )}
            >
              <Banknote size={16} />
              CASH
            </button>
            <button
               onClick={() => setPaymentMethod('card')}
               className={clsx(
                 "flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all",
                 paymentMethod === 'card' ? "bg-sky-500 text-white border-sky-500 shadow-lg scale-105" : "bg-white text-ink-400 border-ink-100"
               )}
            >
              <CreditCard size={16} />
              CARD
            </button>
            <button
               onClick={() => setPaymentMethod('upi')}
               className={clsx(
                 "flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all",
                 paymentMethod === 'upi' ? "bg-purple-500 text-white border-purple-500 shadow-lg scale-105" : "bg-white text-ink-400 border-ink-100"
               )}
            >
              <QrCode size={16} />
              UPI
            </button>
          </div>

          <div className="space-y-2">
            <input 
              type="text" 
              placeholder="Customer Name (Optional)"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-ink-100 text-sm focus:ring-2 focus:ring-amber-500 transition-all font-medium"
            />
          </div>

          <div className="space-y-1.5 pt-2">
            <div className="flex justify-between text-xs font-semibold text-ink-500 uppercase tracking-widest">
              <span>Subtotal</span>
              <span>₹{subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-xs font-semibold text-ink-500 uppercase tracking-widest pb-2 border-b border-ink-200 border-dashed">
              <span>Tax (5%)</span>
              <span>₹{tax.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-lg font-black text-ink-900 pt-1">
              <span>TOTAL</span>
              <span className="text-amber-600">₹{total.toLocaleString()}</span>
            </div>
          </div>

          <button
            disabled={cart.length === 0 || createSale.isPending}
            onClick={handleCheckout}
            className={clsx(
              "w-full py-4 rounded-2xl flex items-center justify-center gap-3 font-bold text-sm tracking-widest uppercase transition-all shadow-xl active:scale-95",
              cart.length === 0 || createSale.isPending 
                ? "bg-ink-100 text-ink-300 cursor-not-allowed shadow-none" 
                : "bg-ink-900 text-white hover:bg-black"
            )}
          >
            {createSale.isPending ? "PROCESING..." : (
              <>
                PROCESS ORDER
                <CheckCircle2 size={18} className="text-amber-500" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Variant Selector Modal */}
      {selectedItemForVariants && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink-900/60 backdrop-blur-md">
           <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
             <div className="p-6 bg-ink-900 text-white relative">
                <button 
                  onClick={() => setSelectedItemForVariants(null)}
                  className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors"
                >
                  <Plus className="rotate-45" size={20} />
                </button>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center">
                    <Package size={24} className="text-amber-500" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-0.5">{selectedItemForVariants.category}</p>
                    <h3 className="text-xl font-bold font-display leading-tight">{selectedItemForVariants.name}</h3>
                  </div>
                </div>
             </div>
             
             <div className="p-4 flex-1">
                <p className="text-[10px] font-bold text-ink-400 uppercase tracking-widest mb-4 px-2">CHOOSE VARIANT</p>
                <div className="space-y-2">
                  {variantsLoading ? (
                    <div className="animate-pulse space-y-2">
                       {[1, 2].map(i => <div key={i} className="h-14 bg-ink-50 rounded-2xl" />)}
                    </div>
                  ) : itemVariants.length === 0 ? (
                    <p className="text-sm text-center py-6 text-ink-400">No variants available for this item</p>
                  ) : (
                    itemVariants.map(v => (
                      <button
                        key={v.id}
                        onClick={() => addToCart(selectedItemForVariants, v)}
                        className="w-full flex items-center justify-between p-4 rounded-2xl border border-ink-100 hover:border-amber-500 hover:bg-amber-50 transition-all group active:scale-[0.98]"
                      >
                        <div className="text-left">
                          <p className="text-sm font-bold text-ink-900">{v.variant_name}</p>
                          <p className="text-[10px] text-ink-400">Available: {v.quantity} units</p>
                        </div>
                        <span className="font-black text-ink-900 group-hover:text-amber-600">₹{v.selling_price}</span>
                      </button>
                    ))
                  )}
                </div>
             </div>
             
             <div className="p-4 bg-ink-50 flex items-center justify-center">
                <button 
                  onClick={() => setSelectedItemForVariants(null)}
                  className="text-xs font-bold text-ink-400 hover:text-ink-600 uppercase tracking-widest transition-colors"
                >
                  Cancel
                </button>
             </div>
           </div>
        </div>
      )}
    </div>
  )
}
