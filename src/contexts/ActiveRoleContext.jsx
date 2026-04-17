import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { roleKey } from '../lib/roles';

const ActiveRoleContext = createContext(null);

const STORAGE_KEY = 'pravas.activeRoleKey';

export function ActiveRoleProvider({ children }) {
  const { roles, user } = useAuth();
  const [activeRoleKey, setActiveRoleKey] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  // Reset selection when the user signs out or their role set changes.
  useEffect(() => {
    if (!user) {
      setActiveRoleKey(null);
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        /* noop */
      }
      return;
    }

    // If the currently-selected role is no longer in the user's role list,
    // clear it so they're forced to re-pick.
    if (activeRoleKey && !roles.some((r) => roleKey(r) === activeRoleKey)) {
      setActiveRoleKey(null);
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        /* noop */
      }
    }
  }, [user, roles, activeRoleKey]);

  const selectRole = useCallback((role) => {
    const key = roleKey(role);
    setActiveRoleKey(key);
    try {
      if (key) sessionStorage.setItem(STORAGE_KEY, key);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* noop */
    }
  }, []);

  const clearRole = useCallback(() => {
    setActiveRoleKey(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* noop */
    }
  }, []);

  const activeRole = roles.find((r) => roleKey(r) === activeRoleKey) ?? null;

  const value = {
    activeRole,
    activeRoleKey,
    selectRole,
    clearRole,
    hasMultipleRoles: roles.length > 1,
  };

  return <ActiveRoleContext.Provider value={value}>{children}</ActiveRoleContext.Provider>;
}

export function useActiveRole() {
  const ctx = useContext(ActiveRoleContext);
  if (!ctx) throw new Error('useActiveRole must be used inside <ActiveRoleProvider>');
  return ctx;
}
