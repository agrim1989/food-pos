import { useQuery } from '@tanstack/react-query'
import { salesApi, usersApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell, Legend
} from 'recharts'
import { TrendingUp, ShoppingBag, DollarSign, Package, CreditCard, Calendar, User, Search } from 'lucide-react'
import { useState } from 'react'

const PIE_COLORS = ['#f59e0b', '#0ea5e9', '#10b981', '#6366f1', '#ec4899']

export default function AnalyticsPage() {
  const { activeBranch } = useAuthStore()
  const [days, setDays] = useState(7)
  const [startDate, setStartDate] = useState<string>('')
  const [endDate, setEndDate] = useState<string>('')
  const [selectedStaffId, setSelectedStaffId] = useState<string>('')
  const branchId = activeBranch?.id

  const { data: staffList } = useQuery({
    queryKey: ['staff-list', branchId],
    queryFn: () => branchId ? usersApi.branchRoster(branchId) : usersApi.list(),
  })

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['sales-analytics', branchId, days, startDate, endDate, selectedStaffId],
    queryFn: () => salesApi.analytics({ 
      branch_id: branchId || undefined, 
      days: startDate ? undefined : days,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      user_id: selectedStaffId || undefined
    }),
  })

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-ink-500 font-medium">Crunching sales data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-ink-900 tracking-tight">Sales Analytics</h1>
          <p className="text-ink-500 mt-1">Detailed performance tracking for {activeBranch?.name || 'all branches'}</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          {/* Staff Filter */}
          <div className="relative group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400 group-focus-within:text-amber-500 transition-colors">
              <User size={16} />
            </div>
            <select
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-ink-100 rounded-xl text-sm font-semibold text-ink-700 outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all appearance-none cursor-pointer"
            >
              <option value="">All Staff</option>
              {staffList?.map((s: any) => (
                <option key={s.id} value={s.id}>{s.username || s.full_name}</option>
              ))}
            </select>
          </div>

          {/* Date Presets */}
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-ink-100 shadow-sm">
            {[1, 7, 30].map(d => (
              <button
                key={d}
                onClick={() => {
                  setDays(d);
                  setStartDate('');
                  setEndDate('');
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  days === d && !startDate
                    ? 'bg-amber-500 text-white shadow-md' 
                    : 'text-ink-500 hover:bg-ink-50'
                }`}
              >
                {d === 1 ? 'Today' : `Last ${d}d`}
              </button>
            ))}
          </div>

          {/* Custom Range */}
          <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-ink-100 shadow-sm">
            <div className="flex items-center gap-1.5 px-2">
              <Calendar size={14} className="text-ink-400" />
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDays(0);
                }}
                className="text-xs font-bold text-ink-700 outline-none bg-transparent"
              />
            </div>
            <div className="w-px h-4 bg-ink-100" />
            <div className="flex items-center gap-1.5 px-2">
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDays(0);
                }}
                className="text-xs font-bold text-ink-700 outline-none bg-transparent"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-6 bg-gradient-to-br from-amber-500 to-orange-600 text-white overflow-hidden relative group">
          <div className="absolute -right-4 -bottom-4 bg-white/10 p-8 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700" />
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-xl">
                <DollarSign size={20} />
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 bg-white/20 backdrop-blur-md rounded-full text-[10px] font-bold">
                <TrendingUp size={10} /> +12%
              </div>
            </div>
            <p className="text-white/80 text-xs font-bold uppercase tracking-wider">Total Revenue</p>
            <h3 className="text-4xl font-display font-bold mt-1">₹{analytics?.total_revenue.toLocaleString()}</h3>
          </div>
        </div>

        <div className="card p-6 border-ink-100 shadow-sm hover:border-sky-200 transition-colors">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2.5 bg-sky-50 text-sky-500 rounded-xl">
              <ShoppingBag size={20} />
            </div>
          </div>
          <p className="text-ink-500 text-xs font-bold uppercase tracking-wider">Total Orders</p>
          <h3 className="text-4xl font-display font-bold text-ink-900 mt-1">{analytics?.total_orders}</h3>
        </div>

        <div className="card p-6 border-ink-100 shadow-sm hover:border-emerald-200 transition-colors">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2.5 bg-emerald-50 text-emerald-500 rounded-xl font-bold">
              <TrendingUp size={20} />
            </div>
          </div>
          <p className="text-ink-500 text-xs font-bold uppercase tracking-wider">Avg Order Value</p>
          <h3 className="text-4xl font-display font-bold text-ink-900 mt-1">
            ₹{analytics?.total_orders ? (analytics.total_revenue / analytics.total_orders).toFixed(0) : 0}
          </h3>
        </div>
      </div>

      {/* Category & Revenue Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="card p-6 shadow-sm border-ink-100 flex flex-col">
          <h3 className="text-sm font-bold text-ink-900 flex items-center gap-2 mb-6">
            <Package size={16} className="text-amber-500" />
            CATEGORY PERFORMANCE
          </h3>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics?.category_breakdown}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="revenue"
                  nameKey="category"
                >
                  {analytics?.category_breakdown.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(val: any) => [`₹${Number(val).toLocaleString()}`, 'Revenue']}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                />
                <Legend verticalAlign="bottom" height={36} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 shadow-sm border-ink-100 flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-sm font-bold text-ink-900 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-amber-500" />
              REVENUE TREND
            </h3>
          </div>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.daily_sales}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#64748b', fontSize: 11, fontWeight: 500}}
                  dy={10} 
                  tickFormatter={(val: any) => (typeof val === 'string' ? val.split('-').slice(1).join('/') : '')}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#64748b', fontSize: 11, fontWeight: 500}}
                  tickFormatter={(val) => `₹${val}`}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', padding: '12px' }}
                  itemStyle={{ fontWeight: 600, fontSize: '13px' }}
                  labelStyle={{ marginBottom: '4px', fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}
                  formatter={(val: any) => [`₹${Number(val || 0).toLocaleString()}`, 'Revenue']}
                />
                <Area 
                  type="monotone" 
                  dataKey="total_sales" 
                  stroke="#f59e0b" 
                  strokeWidth={4} 
                  fillOpacity={1} 
                  fill="url(#colorSales)"
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8">
          {/* Top Items List */}
          <div className="card p-6 shadow-sm border-ink-100 flex flex-col">
             <h3 className="text-sm font-bold text-ink-900 flex items-center gap-2 mb-6">
                <Package size={16} className="text-sky-500" />
                TOP SELLING ITEMS
              </h3>
              <div className="space-y-4">
                {analytics?.top_items.length === 0 ? (
                  <p className="text-ink-400 text-sm text-center py-10">No sales data yet</p>
                ) : analytics?.top_items.map((item, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-lg bg-ink-50 flex items-center justify-center font-bold text-xs text-ink-400 shrink-0">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink-900 truncate">{item.name}</p>
                      <p className="text-xs text-ink-500">{item.quantity} units sold</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-ink-900">₹{item.revenue.toLocaleString()}</p>
                      <div className="w-24 h-1.5 bg-ink-50 rounded-full mt-1.5 overflow-hidden">
                        <div 
                          className="h-full bg-amber-500" 
                          style={{ width: `${(item.revenue / (analytics?.top_items[0]?.revenue || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
          </div>

          {/* Payment Breakdown Pie */}
          <div className="card p-6 shadow-sm border-ink-100 flex flex-col">
             <h3 className="text-sm font-bold text-ink-900 flex items-center gap-2 mb-6">
                <CreditCard size={16} className="text-emerald-500" />
                PAYMENT METHODS
              </h3>
              <div className="h-[180px] w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics?.payment_breakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="revenue"
                      nameKey="method"
                    >
                      {analytics?.payment_breakdown.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(val: any) => [`₹${Number(val).toLocaleString()}`, 'Total']}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                    />
                    <Legend verticalAlign="middle" align="right" layout="vertical" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="card shadow-sm border-ink-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-ink-100 flex items-center justify-between bg-ink-50/50">
          <h3 className="text-sm font-bold text-ink-900">RECENT SALES</h3>
          <button className="text-xs font-bold text-amber-600 hover:text-amber-700">View All</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-ink-50 text-[10px] uppercase tracking-wider text-ink-400 font-bold">
                <th className="px-6 py-3">Order ID</th>
                <th className="px-6 py-3">Branch</th>
                <th className="px-6 py-3">Time</th>
                <th className="px-6 py-3">Method</th>
                <th className="px-6 py-3">Items</th>
                <th className="px-6 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-50">
              {analytics?.recent_sales.map(sale => (
                <tr key={sale.id} className="hover:bg-ink-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <span className="text-xs font-mono text-ink-500">#{sale.id.slice(-6).toUpperCase()}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-semibold text-ink-900">{sale.branch_name || 'Main'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs text-ink-900 font-medium">
                      {new Date(sale.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="text-[10px] text-ink-400">
                      {new Date(sale.created_at).toLocaleDateString()}
                    </p>
                  </td>
                  <td className="px-6 py-4 text-xs">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tight ${
                      sale.payment_method === 'cash' ? 'bg-amber-50 text-amber-700' :
                      sale.payment_method === 'card' ? 'bg-sky-50 text-sky-700' :
                      'bg-emerald-50 text-emerald-700'
                    }`}>
                      {sale.payment_method}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs text-ink-600 truncate max-w-[200px]">
                      {sale.items.map(i => `${i.quantity}x ${i.item_name}`).join(', ')}
                    </p>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <p className="text-sm font-bold text-ink-900">₹{sale.total_amount.toLocaleString()}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
