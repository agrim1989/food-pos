import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChefHat, Loader2, ArrowRight, Building2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { authApi, storesApi } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { Branch, User } from '@/types'

type Step = 'login' | 'branch'

const DEMO = [
  { u: 'admin', label: 'Admin',     sub: 'All branches'        },
  { u: 'john',  label: 'John Doe',  sub: 'Koramangala manager' },
  { u: 'sarah', label: 'Sarah Kim', sub: 'Indiranagar manager' },
  { u: 'ravi',  label: 'Ravi',      sub: 'Koramangala staff'   },
  { u: 'meera', label: 'Meera',     sub: 'Indiranagar staff'   },
]

export default function LoginPage() {
  const [step, setStep]         = useState<Step>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)
  const [branches, setBranches] = useState<Branch[]>([])
  const [pendingUser, setPendingUser] = useState<User | null>(null)

  const { setUser, setActiveBranch } = useAuthStore()
  const navigate = useNavigate()

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const data = await authApi.login(username, password)
      const user: User = {
        user_id: data.user_id,
        user_name: data.user_name,
        role: data.role,
        store_id: data.store_id,
        allowed_branch_ids: data.allowed_branch_ids,
        access_token: data.access_token,
      }
      localStorage.setItem('token', data.access_token)
      setPendingUser(user)
      const branchList = await storesApi.branches(data.store_id)
      setBranches(branchList)
      setStep('branch')
    } catch {
      toast.error('Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  function handleBranchSelect(branch: Branch) {
    if (!pendingUser) return
    setUser(pendingUser)
    setActiveBranch(branch)
    toast.success(`Welcome, ${pendingUser.user_name}!`)
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-ink-900 flex items-center justify-center p-4"
      style={{ backgroundImage: 'radial-gradient(circle at 30% 40%, rgba(245,158,11,0.08) 0%, transparent 60%), radial-gradient(circle at 70% 80%, rgba(14,165,233,0.06) 0%, transparent 50%)' }}>
      <div className="w-full max-w-sm animate-slide-up">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-amber-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-amber-500/30">
            <ChefHat size={28} className="text-white" />
          </div>
          <h1 className="font-display font-bold text-2xl text-white">Burger Republic</h1>
          <p className="text-white/40 text-sm mt-1">Food Ordering POS</p>
        </div>

        {step === 'login' && (
          <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-6">
            <p className="text-white/60 text-xs font-medium uppercase tracking-widest mb-5 text-center">Sign In</p>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label text-white/40">Username</label>
                <input className="input bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:ring-amber-500"
                  placeholder="john" value={username} onChange={e => setUsername(e.target.value)} required />
              </div>
              <div>
                <label className="label text-white/40">Password</label>
                <input type="password" className="input bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:ring-amber-500"
                  placeholder="password" value={password} onChange={e => setPassword(e.target.value)} required />
              </div>
              <button type="submit" disabled={loading} className="btn-amber w-full justify-center py-2.5 mt-1">
                {loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                Sign In
              </button>
            </form>
            <div className="mt-5 pt-4 border-t border-white/10">
              <p className="text-white/30 text-xs text-center mb-3 font-mono">— demo accounts (password: password) —</p>
              <div className="space-y-1.5">
                {DEMO.map(d => (
                  <button key={d.u} onClick={() => { setUsername(d.u); setPassword('password') }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all group">
                    <div className="text-left">
                      <p className="text-white/70 text-xs font-medium group-hover:text-white transition-colors">{d.label}</p>
                      <p className="text-white/30 text-[10px]">{d.sub}</p>
                    </div>
                    <span className="font-mono text-[10px] text-white/30 group-hover:text-amber-400 transition-colors">{d.u}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 'branch' && (
          <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-5">
              <Building2 size={16} className="text-amber-400" />
              <p className="text-white/80 text-sm font-medium">Select your branch</p>
            </div>
            {pendingUser?.role === 'admin' && (
              <p className="text-white/45 text-xs mb-4 leading-relaxed">
                As admin, every branch in your store is listed below. Choose the branch you want to work in for this
                session (items, activity feed, and reports use this workspace). You can switch later from the sidebar.
              </p>
            )}
            <div className="space-y-2">
              {branches.map(branch => (
                <button key={branch.id} onClick={() => handleBranchSelect(branch)}
                  className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-white/5 hover:bg-amber-500/10 border border-white/10 hover:border-amber-500/40 transition-all group text-left">
                  <div>
                    <p className="text-white font-medium text-sm group-hover:text-amber-400 transition-colors">{branch.name}</p>
                    <p className="text-white/40 text-xs mt-0.5">{branch.address}</p>
                    <p className="text-white/30 text-[10px] mt-0.5">Manager: {branch.manager_name}</p>
                  </div>
                  <ArrowRight size={15} className="text-white/20 group-hover:text-amber-400 transition-colors shrink-0 ml-2" />
                </button>
              ))}
            </div>
            <button onClick={() => setStep('login')}
              className="mt-4 w-full text-center text-xs text-white/30 hover:text-white/60 transition-colors">
              ← Back to login
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
