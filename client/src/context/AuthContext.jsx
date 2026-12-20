import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
const AuthContext = createContext(undefined);
const TOKEN_STORAGE_KEY = 'bb_jwt_token';
export const DEMO_ACCOUNTS = [
  {
    label: 'Ananya V. (Seeker)',
    role: 'Seeker · Needs Blood',
    email: 'ananya.seeker@bloodbuddy.demo',
  },
  {
    label: 'Rahul S. (O+ · 1.1 km)',
    role: 'Donor · Guard Rank',
    email: 'rahul.donor@bloodbuddy.demo',
  },
];

/**
 * Provider: AuthProvider
 * Purpose: Manages JWT session persistence, authenticated user hydration, one-click Demo Switcher,
 *          and availability/geolocation updates.
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [activeMatches, setActiveMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const authHeaders = useCallback(
    (overrideToken) => {
      const t = overrideToken ?? token;
      return t ? { Authorization: `Bearer ${t}` } : {};
    },
    [token],
  );
  const refreshProfile = useCallback(
    async (overrideToken) => {
      const activeToken = overrideToken ?? token;
      if (!activeToken) {
        setUser(null);
        setCertificates([]);
        setActiveMatches([]);
        setLoading(false);
        return;
      }
      try {
        const res = await axios.get('/api/auth/me', {
          headers: authHeaders(activeToken),
        });
        setUser(res.data.user);
        setCertificates(res.data.certificates || []);
        setActiveMatches(res.data.activeMatches || []);
      } catch {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    },
    [token, authHeaders],
  );
  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);
  const persistSession = useCallback(
    async (newToken, profile) => {
      localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
      setToken(newToken);
      setUser(profile);
      await refreshProfile(newToken);
    },
    [refreshProfile],
  );
  const login = useCallback(
    async (email, password) => {
      const res = await axios.post('/api/auth/login', { email, password });
      await persistSession(res.data.token, res.data.user);
    },
    [persistSession],
  );
  const register = useCallback(
    async (payload) => {
      const res = await axios.post('/api/auth/register', payload);
      await persistSession(res.data.token, res.data.user);
    },
    [persistSession],
  );
  const demoSwitchAccount = useCallback(
    async (email) => {
      const res = await axios.post('/api/auth/demo-login', { email });
      await persistSession(res.data.token, res.data.user);
    },
    [persistSession],
  );
  const updateAvailability = useCallback(
    async (isAvailable, coords) => {
      if (!token) return;
      const res = await axios.patch(
        '/api/users/availability',
        { isAvailable, lng: coords?.lng, lat: coords?.lat },
        { headers: authHeaders() },
      );
      setUser(res.data.user);
    },
    [token, authHeaders],
  );
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setCertificates([]);
    setActiveMatches([]);
  }, []);
  const deleteAccount = useCallback(async () => {
    if (!token) return;
    await axios.delete('/api/auth/me', { headers: authHeaders() });
    logout();
  }, [token, authHeaders, logout]);
  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        certificates,
        activeMatches,
        loading,
        login,
        register,
        demoSwitchAccount,
        refreshProfile: () => refreshProfile(),
        updateAvailability,
        logout,
        deleteAccount,
      }}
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
