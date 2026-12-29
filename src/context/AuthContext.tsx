import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User, UserRole } from '../types';
import { AUTH_EXPIRED_EVENT, apiRequest } from '../lib/api';
import { claimBrowserRole, clearAuthSession, getAuthToken, releaseBrowserRole, SESSION_STORAGE_KEY, TOKEN_STORAGE_KEY } from '../lib/session';

const LEGACY_USERS_STORAGE_KEY = 'e26_trade_users_v2';
const REMEMBER_STORAGE_KEY = 'e26_trade_remember_email';

interface LoginResult {
  success: boolean;
  user?: User;
  error?: string;
}

interface CreateUserInput {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: UserRole;
  territory?: string;
  companyName?: string;
  dealerId?: string;
  retailerId?: string;
}

interface AuthContextValue {
  users: User[];
  currentUser: User | null;
  rememberedEmail: string;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<LoginResult>;
  logout: () => void;
  createUser: (input: CreateUserInput) => Promise<{ success: boolean; user?: User; error?: string }>;
  updateUser: (id: string, updates: Partial<Omit<User, 'id' | 'createdAt'>>) => Promise<{ success: boolean; error?: string }>;
  toggleUserStatus: (id: string) => Promise<{ success: boolean; error?: string }>;
  deleteUser: (id: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function clearLocalCaches() {
  [
    LEGACY_USERS_STORAGE_KEY,
    'e26_trade_dealers_v3',
    'e26_trade_retailers_v3',
    'e26_trade_products_v3',
    'e26_trade_suppliers_v3',
    'e26_trade_pricelists_v3',
    'e26_trade_orders_v3',
    'e26_trade_movements_v3',
    'e26_trade_invoices_v3',
    'e26_trade_payments_v3',
    'e26_trade_followups_v3',
  ].forEach((key) => localStorage.removeItem(key));
}

function loadStoredSession(): User | null {
  try {
    // Only trust a stored session when an API JWT is present
    if (!getAuthToken()) {
      return null;
    }
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as User;
      return { ...parsed, password: '' };
    }
  } catch {
    return null;
  }
  return null;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(loadStoredSession);
  const [rememberedEmail, setRememberedEmail] = useState<string>(
    () => localStorage.getItem(REMEMBER_STORAGE_KEY) || ''
  );

  const clearSession = useCallback(() => {
    setCurrentUser(null);
    setUsers([]);
    releaseBrowserRole();
    clearAuthSession();
    clearLocalCaches();
  }, []);

  // Remove any legacy plaintext-password user cache left from earlier builds
  useEffect(() => {
    localStorage.removeItem(LEGACY_USERS_STORAGE_KEY);
  }, []);

  // Auto sign out whenever any API call returns 401 (expired/invalid/revoked JWT)
  useEffect(() => {
    const onExpired = () => clearSession();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [clearSession]);

  // Verify active JWT session against backend on startup / role change
  useEffect(() => {
    const token = getAuthToken();
    if (!currentUser || !token) return;
    let cancelled = false;
    void apiRequest<Omit<User, 'password'>>('/api/auth/me')
      .then((profile) => {
        if (cancelled) return;
        const safeUser: User = { ...profile, password: '' };
        setCurrentUser(safeUser);
        const serialized = JSON.stringify(safeUser);
        sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
      })
      .catch(() => {
        // 401 already clears session via AUTH_EXPIRED_EVENT
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  // Load authoritative user list from PostgreSQL for Admin
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'ADMIN' || !getAuthToken()) {
      setUsers(currentUser ? [currentUser] : []);
      return;
    }
    let cancelled = false;
    void apiRequest<Omit<User, 'password'>[]>('/api/users')
      .then((remoteUsers) => {
        if (cancelled) return;
        setUsers(remoteUsers.map((user) => ({ ...user, password: '' })));
      })
      .catch(() => {
        if (!cancelled) setUsers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.role]);

  const login = async (email: string, password: string, rememberMe = true): Promise<LoginResult> => {
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const result = await apiRequest<{ token: string; user: Omit<User, 'password'> }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      const safeUser: User = { ...result.user, password: '' };
      const serialized = JSON.stringify(safeUser);

      const roleLock = claimBrowserRole(safeUser.role, safeUser.email);
      if (!roleLock.allowed) {
        await apiRequest('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${result.token}` },
        }).catch(() => undefined);
        return {
          success: false,
          error: `Another role (${roleLock.activeRole}) is already active in this browser. Log out that role before signing in as ${safeUser.role}.`,
        };
      }

      sessionStorage.setItem(TOKEN_STORAGE_KEY, result.token);
      setCurrentUser(safeUser);

      // The email may be remembered globally, but the authenticated session
      // remains isolated to this tab.
      sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
      if (rememberMe) {
        localStorage.setItem(REMEMBER_STORAGE_KEY, safeUser.email);
        setRememberedEmail(safeUser.email);
      } else {
        localStorage.removeItem(REMEMBER_STORAGE_KEY);
        setRememberedEmail('');
      }

      return { success: true, user: safeUser };
    } catch (apiError) {
      return {
        success: false,
        error: apiError instanceof Error ? apiError.message : 'Invalid email or password.',
      };
    }
  };

  const logout = () => {
    const token = getAuthToken();
    if (token) {
      void apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {
        // Ignore network errors during logout cleanup.
      });
    }
    clearSession();
  };

  const createUser = async (input: CreateUserInput): Promise<{ success: boolean; user?: User; error?: string }> => {
    const normalizedEmail = input.email.trim().toLowerCase();
    try {
      const remoteUser = await apiRequest<Omit<User, 'password'>>('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: input.fullName.trim(),
          email: normalizedEmail,
          phoneNumber: input.phoneNumber.trim(),
          password: input.password,
          role: input.role,
          territory: input.territory || 'Assigned Region',
          ...(input.dealerId ? { dealerId: input.dealerId } : {}),
          ...(input.retailerId ? { retailerId: input.retailerId } : {}),
        }),
      });
      const safeUser: User = { ...remoteUser, password: '' };
      setUsers((prev) => [safeUser, ...prev]);
      return { success: true, user: safeUser };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unable to create user.',
      };
    }
  };

  const updateUser = async (id: string, updates: Partial<Omit<User, 'id' | 'createdAt'>>) => {
    try {
      const payload = Object.fromEntries(
        Object.entries(updates).filter(([key, value]) => key !== 'password' || Boolean(value))
      );
      const remote = await apiRequest<Omit<User, 'password'>>(`/api/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const nextUser: User = { ...remote, password: '' };
      setUsers((prev) => prev.map((user) => (user.id === id ? nextUser : user)));
      if (currentUser?.id === id) {
        setCurrentUser(nextUser);
        const serialized = JSON.stringify(nextUser);
        sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unable to update user.' };
    }
  };

  const toggleUserStatus = async (id: string) => {
    const user = users.find((item) => item.id === id);
    if (!user) return { success: false, error: 'User not found.' };
    try {
      const status = user.status === 'Active' ? 'Inactive' : 'Active';
      await apiRequest(`/api/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setUsers((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unable to update status.' };
    }
  };

  const deleteUser = async (id: string) => {
    try {
      await apiRequest(`/api/users/${id}`, { method: 'DELETE' });
      setUsers((prev) => prev.filter((user) => user.id !== id));
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unable to delete user.' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        users,
        currentUser,
        rememberedEmail,
        login,
        logout,
        createUser,
        updateUser,
        toggleUserStatus,
        deleteUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
