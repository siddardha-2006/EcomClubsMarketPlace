import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  fetchCurrentUser,
  loginRequest,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../api/apiClient';
import type { User } from '../types/models';
import { applyPanelTheme, resolvePanelTheme, SUPER_ADMIN_THEME, type PanelTheme } from '../utils/clubTheme';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  theme: PanelTheme;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSuperAdmin: boolean;
  isClubAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  updateClubLogoInSession: (logoUrl: string | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<User | null>(() => {
    const initialUser = readStoredUser();
    applyPanelTheme(resolvePanelTheme(initialUser));
    return initialUser;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const hasToken = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
    const hasUser = Boolean(readStoredUser());
    return hasToken && !hasUser;
  });

  const theme = useMemo(() => resolvePanelTheme(user), [user]);

  useEffect(() => {
    applyPanelTheme(theme);
  }, [theme]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    applyPanelTheme(SUPER_ADMIN_THEME);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleExpired = () => logout();
    window.addEventListener('campus-auth-expired', handleExpired);
    return () => window.removeEventListener('campus-auth-expired', handleExpired);
  }, [logout]);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    fetchCurrentUser()
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
        }
      })
      .catch(() => {
        if (!cancelled) {
          logout();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await loginRequest(email, password);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    applyPanelTheme(resolvePanelTheme(res.user));
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const updateClubLogoInSession = useCallback((logoUrl: string | null) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, club_logo_url: logoUrl };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        theme,
        isAuthenticated: Boolean(token && user),
        isLoading,
        isSuperAdmin: user?.role === 'super_admin',
        isClubAdmin: user?.role === 'club_admin',
        login,
        logout,
        updateClubLogoInSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
