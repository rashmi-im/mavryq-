import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, login as apiLogin, register as apiRegister, setUnauthorizedHandler } from '@/services/api'
import { tokenStorage } from '@/utils/tokenStorage'
import type { LoginRequest, RegisterRequest, User } from '@/types'

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthContextValue {
  user: User | null
  status: AuthStatus
  login: (payload: LoginRequest) => Promise<User>
  register: (payload: RegisterRequest) => Promise<User>
  updateUser: (updatedUser: User) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const updateUser = useCallback((updatedUser: User) => {
    setUser(updatedUser)
  }, [])

  const logout = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
    setStatus('unauthenticated')
  }, [])

  // Resolve any token already in storage (page refresh, new tab) into a
  // real session by re-fetching the current user, rather than trusting the
  // token blindly.
  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      const token = tokenStorage.get()
      if (!token) {
        setStatus('unauthenticated')
        return
      }
      try {
        const me = await getMe()
        if (!cancelled) {
          setUser(me)
          setStatus('authenticated')
        }
      } catch {
        if (!cancelled) {
          tokenStorage.clear()
          setUser(null)
          setStatus('unauthenticated')
        }
      }
    }

    bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  // Any API call that gets a 401 anywhere in the app routes through here.
  useEffect(() => {
    setUnauthorizedHandler(() => logout())
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const login = useCallback(async (payload: LoginRequest): Promise<User> => {
    const res = await apiLogin(payload)
    tokenStorage.set(res.access_token)
    setUser(res.user)
    setStatus('authenticated')
    return res.user
  }, [])

  const register = useCallback(async (payload: RegisterRequest): Promise<User> => {
    const res = await apiRegister(payload)
    tokenStorage.set(res.access_token)
    setUser(res.user)
    setStatus('authenticated')
    return res.user
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, updateUser, logout }),
    [user, status, login, register, updateUser, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}


export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
