import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User } from '../auth/auth.types';
import { setMemoryToken, getMemoryToken } from '../api/client';

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  authenticated: boolean;
  isLoading: boolean;
  loading: boolean;
  login: (userData: User, token?: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = sessionStorage.getItem('vka_auth_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState<string | null>(() => {
    try {
      const memToken = getMemoryToken();
      if (memToken) return memToken;
      const storedToken = sessionStorage.getItem('vka_auth_token');
      if (storedToken) {
        setMemoryToken(storedToken);
        return storedToken;
      }
      return null;
    } catch {
      return null;
    }
  });

  // If user is already cached or definitely unauthenticated, start with isLoading: false for 0ms instantaneous render
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    try {
      const hasToken = !!(getMemoryToken() || sessionStorage.getItem('vka_auth_token'));
      const hasUser = !!sessionStorage.getItem('vka_auth_user');
      if (!hasToken && !hasUser) return false;
      return !hasUser;
    } catch {
      return false;
    }
  });

  // Reusable refresh caller via secure HttpOnly cookie
  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user) {
          const newToken = data.accessToken || data.token || null;
          setUser(data.user);
          setToken(newToken);
          setMemoryToken(newToken);
          try {
            sessionStorage.setItem('vka_auth_user', JSON.stringify(data.user));
            if (newToken) sessionStorage.setItem('vka_auth_token', newToken);
          } catch {
            // Ignore
          }
          return true;
        }
      }
    } catch {
      // Refresh failed
    }

    return false;
  }, []);

  // Refresh user data from authority (/api/auth/me)
  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      const currentToken = getMemoryToken() || sessionStorage.getItem('vka_auth_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentToken) {
        headers['Authorization'] = `Bearer ${currentToken}`;
      }

      const res = await fetch('/api/auth/me', {
        headers,
        credentials: 'include'
      });

      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          setUser(data.user);
          const newToken = data.accessToken || data.token || currentToken;
          if (newToken) {
            setToken(newToken);
            setMemoryToken(newToken);
          }
          try {
            sessionStorage.setItem('vka_auth_user', JSON.stringify(data.user));
            if (newToken) sessionStorage.setItem('vka_auth_token', newToken);
          } catch {
            // Ignore
          }
          return;
        }
      }

      setUser(null);
      setToken(null);
      setMemoryToken(null);
      try {
        sessionStorage.removeItem('vka_auth_user');
        sessionStorage.removeItem('vka_auth_token');
      } catch {
        // Ignore
      }
    } catch {
      // Silent error
    }
  }, []);

  // Session restoration on startup:
  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      try {
        const currentToken = getMemoryToken() || sessionStorage.getItem('vka_auth_token');
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (currentToken) {
          headers['Authorization'] = `Bearer ${currentToken}`;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);

        const res = await fetch('/api/auth/me', {
          headers,
          credentials: 'include',
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.authenticated && data.user) {
            setUser(data.user);
            const verifiedToken = data.accessToken || data.token || currentToken;
            setToken(verifiedToken);
            setMemoryToken(verifiedToken);
            try {
              sessionStorage.setItem('vka_auth_user', JSON.stringify(data.user));
              if (verifiedToken) sessionStorage.setItem('vka_auth_token', verifiedToken);
            } catch {
              // Ignore
            }
            return;
          }
        }

        // If explicitly unauthenticated on backend, clear local state
        if (isMounted && res.status === 401) {
          setUser(null);
          setToken(null);
          setMemoryToken(null);
          try {
            sessionStorage.removeItem('vka_auth_user');
            sessionStorage.removeItem('vka_auth_token');
          } catch {
            // Ignore
          }
        }
      } catch {
        // Network offline / backend warming up / timeout - preserve cached session
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback((userData: User, tokenStr?: string) => {
    setUser(userData);
    try {
      sessionStorage.setItem('vka_auth_user', JSON.stringify(userData));
      if (tokenStr) {
        setToken(tokenStr);
        setMemoryToken(tokenStr);
        sessionStorage.setItem('vka_auth_token', tokenStr);
      }
    } catch {
      // Ignore
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
    } catch {
      // Continue client cleanup even if network fails
    } finally {
      setUser(null);
      setToken(null);
      setMemoryToken(null);
      try {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        localStorage.removeItem('vka_parent_active_child_id');
        sessionStorage.clear();
      } catch {
        // Ignore storage access errors
      }
      // Redirect to login to prevent back-button navigation restoration
      window.location.href = '/login';
    }
  }, []);

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        authenticated: isAuthenticated,
        isLoading,
        loading: isLoading,
        login,
        logout,
        refreshUser,
        refreshSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
