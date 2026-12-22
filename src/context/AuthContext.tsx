import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearQueryCache } from '../lib/useQuery';
import { api } from '../services';
import type { MemberUser } from '../services/http';
import { onSessionExpired } from '../services/http/client';
type Status = 'loading' | 'authenticated' | 'anonymous';

type AuthValue = {
  user: MemberUser | null;
  status: Status;
  login: (credentials: { userId: string; password: string }) => Promise<{ user: MemberUser }>;
  demoLogin: (kind: 'active' | 'fresh') => Promise<MemberUser>;
  logout: () => Promise<void>;
  setUser: (user: MemberUser) => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MemberUser | null>(null);
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    let active = true;
    onSessionExpired(() => {
      if (!active) return;
      clearQueryCache();
      setUser(null);
      setStatus('anonymous');
    });
    api.auth
      .me()
      .then(next => {
        if (active) {
          setUser(next);
          setStatus('authenticated');
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setStatus('anonymous');
        }
      });
    return () => {
      active = false;
      onSessionExpired(null);
    };
  }, []);

  const login = useCallback(async (credentials: { userId: string; password: string }) => {
    const res = await api.auth.login(credentials);
    clearQueryCache();
    setUser(res.user);
    setStatus('authenticated');
    return res;
  }, []);

  const demoLogin = useCallback(async (kind: 'active' | 'fresh') => {
    const res = await api.auth.demoLogin(kind);
    clearQueryCache();
    const next = (res as { user: MemberUser }).user;
    setUser(next);
    setStatus('authenticated');
    return next;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      clearQueryCache();
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  const value = useMemo(
    () => ({ user, status, login, demoLogin, logout, setUser }),
    [user, status, login, demoLogin, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
