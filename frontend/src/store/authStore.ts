import { create } from 'zustand'
import type { User, Branch } from '@/types'

interface AuthState {
  user: User | null
  activeBranch: Branch | null
  setUser: (u: User) => void
  setActiveBranch: (b: Branch) => void
  logout: () => void
}

const stored     = localStorage.getItem('user')
const storedBranch = localStorage.getItem('branch')

export const useAuthStore = create<AuthState>(set => ({
  user:         stored       ? JSON.parse(stored)       : null,
  activeBranch: storedBranch ? JSON.parse(storedBranch) : null,
  setUser: (u) => {
    localStorage.setItem('user', JSON.stringify(u))
    localStorage.setItem('token', u.access_token)
    set({ user: u })
  },
  setActiveBranch: (b) => {
    localStorage.setItem('branch', JSON.stringify(b))
    set({ activeBranch: b })
  },
  logout: () => {
    localStorage.removeItem('user')
    localStorage.removeItem('token')
    localStorage.removeItem('branch')
    set({ user: null, activeBranch: null })
  },
}))
