import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.ts';
import { signOutFirebase } from '../lib/firebaseAuth.ts';
import type { UserProfile } from '../types.ts';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  signInDemoStudent: () => Promise<UserProfile>;
  signInDemoAdmin: () => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: UserProfile | null }>('/api/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await Promise.allSettled([
        apiRequest('/api/auth/logout', { method: 'POST' }),
        signOutFirebase(),
      ]);
    } finally {
      setUser(null);
    }
  }, []);

  const signInDemoStudent = useCallback(async () => {
    const res = await apiRequest<{ user: UserProfile }>('/api/auth/demo-student', { method: 'POST' });
    setUser(res.user);
    return res.user;
  }, []);

  const signInDemoAdmin = useCallback(async () => {
    const res = await apiRequest<{ user: UserProfile }>('/api/auth/demo-admin', { method: 'POST' });
    setUser(res.user);
    return res.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, refreshUser, setUser, logout, signInDemoStudent, signInDemoAdmin }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
