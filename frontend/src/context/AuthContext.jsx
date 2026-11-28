import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, getStoredAuth, setOnUnauthorized, setStoredAuth } from '../api/client';

const AuthContext = createContext(null);

function parseJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const payload = parseJwtPayload(token);
  if (!payload?.exp) return false;
  return Date.now() >= payload.exp * 1000;
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    const saved = getStoredAuth();
    if (saved?.token && !isTokenExpired(saved.token)) {
      return saved;
    }
    setStoredAuth(null);
    return null;
  });

  const [sessionNotice, setSessionNotice] = useState('');

  const logout = useCallback((notice = '') => {
    setStoredAuth(null);
    setAuth(null);
    setSessionNotice(notice);
  }, []);

  useEffect(() => {
    setOnUnauthorized((message) => {
      logout(message || 'Session expired. Please login again.');
    });
    return () => setOnUnauthorized(null);
  }, [logout]);

  useEffect(() => {
    if (!auth?.token) return;
    const payload = parseJwtPayload(auth.token);
    if (!payload?.exp) return;
    const msLeft = payload.exp * 1000 - Date.now();
    if (msLeft <= 0) {
      logout('Session expired. Please login again.');
      return;
    }
    const timer = setTimeout(() => {
      logout('Session expired. Please login again.');
    }, msLeft);
    return () => clearTimeout(timer);
  }, [auth, logout]);

  const login = useCallback(async ({ email, password }) => {
    const res = await authApi.login({ email, password });
    if (!res?.token) {
      throw new Error(res?.message || 'Invalid Email or Password');
    }
    const jwtPayload = parseJwtPayload(res.token);
    const session = {
      token: res.token,
      role: (res.role || jwtPayload?.role || 'EMPLOYEE').toUpperCase(),
      email: jwtPayload?.sub || email,
    };
    setStoredAuth(session);
    setAuth(session);
    setSessionNotice('');
    return session;
  }, []);

  const signup = useCallback(async ({ username, email, password, role }) => {
    const message = await authApi.signup({ username, email, password, role });
    if (typeof message === 'string' && message.toLowerCase().includes('already')) {
      throw new Error(message);
    }
    return message;
  }, []);

  const value = {
    auth,
    token: auth?.token || null,
    email: auth?.email || null,
    role: auth?.role || null,
    isAdmin: auth?.role === 'ADMIN',
    isAuthenticated: Boolean(auth?.token),
    sessionNotice,
    clearSessionNotice: () => setSessionNotice(''),
    login,
    signup,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
