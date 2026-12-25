import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi, setAuthToken } from '../services/api';

const AuthContext = createContext(null);

function isPrivilegedUser(userObj) {
  return (
    userObj?.role === 'super_admin' ||
    userObj?.role === 'admin' ||
    Boolean(userObj?.is_admin)
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('campussplit_user');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      console.warn('Failed to parse cached user:', e);
      return null;
    }
  });
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem('campussplit_token') || null;
    } catch (e) {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const clearAllSessions = () => {
    setUser(null);
    setToken(null);
    setAuthToken(null);
    localStorage.removeItem('campussplit_user');
    localStorage.removeItem('campussplit_token');
    localStorage.removeItem('campussplit_admin_token');
    localStorage.removeItem('campussplit_admin_user');
  };

  useEffect(() => {
    let isMounted = true;

    async function verifyUser() {
      const storedToken =
        localStorage.getItem('campussplit_token') ||
        localStorage.getItem('campussplit_admin_token');

      if (storedToken) {
        try {
          if (!localStorage.getItem('campussplit_token')) {
            localStorage.setItem('campussplit_token', storedToken);
          }

          const verifyPromise = authApi.getMe();
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Auth verify timeout')), 6000)
          );

          const res = await Promise.race([verifyPromise, timeoutPromise]);
          if (isMounted && res?.user) {
            setUser(res.user);
            localStorage.setItem('campussplit_user', JSON.stringify(res.user));

            if (isPrivilegedUser(res.user)) {
              localStorage.setItem('campussplit_admin_token', storedToken);
              localStorage.setItem(
                'campussplit_admin_user',
                JSON.stringify({
                  id: res.user.id,
                  name: res.user.name,
                  email: res.user.email,
                  admin_id: res.user.admin_id || null,
                  role: res.user.role,
                  is_admin: true,
                })
              );
            } else {
              localStorage.removeItem('campussplit_admin_token');
              localStorage.removeItem('campussplit_admin_user');
            }
          }
        } catch (err) {
          console.warn('Session verification notice:', err.message);
          // Clear expired/invalid sessions; keep cached user only for offline/network errors
          if (!err.isNetworkError && (err.status === 401 || err.status === 403)) {
            if (isMounted) clearAllSessions();
          }
        }
      }
      if (isMounted) setLoading(false);
    }

    verifyUser();

    const handleAuthLogout = () => {
      clearAllSessions();
    };
    window.addEventListener('auth-logout', handleAuthLogout);
    return () => {
      isMounted = false;
      window.removeEventListener('auth-logout', handleAuthLogout);
    };
  }, []);

  const login = async (email, password) => {
    // Always clear any prior user/admin tokens before establishing a fresh session
    clearAllSessions();

    const data = await authApi.login({ email, password });
    setUser(data.user);
    setToken(data.token);
    setAuthToken(data.token);
    localStorage.setItem('campussplit_user', JSON.stringify(data.user));

    if (isPrivilegedUser(data.user)) {
      localStorage.setItem('campussplit_admin_token', data.token);
      localStorage.setItem(
        'campussplit_admin_user',
        JSON.stringify({
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          admin_id: data.user.admin_id || null,
          role: data.user.role,
          is_admin: true,
        })
      );
    }

    return data.user;
  };

  const register = async (userData) => {
    clearAllSessions();
    const data = await authApi.register(userData);
    setUser(data.user);
    setToken(data.token);
    setAuthToken(data.token);
    localStorage.setItem('campussplit_user', JSON.stringify(data.user));
    return data.user;
  };

  const logout = () => {
    clearAllSessions();
  };

  const setAuthSession = (userData, userToken) => {
    if (!isPrivilegedUser(userData)) {
      localStorage.removeItem('campussplit_admin_token');
      localStorage.removeItem('campussplit_admin_user');
    } else {
      localStorage.setItem('campussplit_admin_token', userToken);
      localStorage.setItem(
        'campussplit_admin_user',
        JSON.stringify({
          id: userData.id,
          name: userData.name,
          email: userData.email,
          admin_id: userData.admin_id || null,
          role: userData.role,
          is_admin: true,
        })
      );
    }
    setUser(userData);
    setToken(userToken);
    setAuthToken(userToken);
    localStorage.setItem('campussplit_user', JSON.stringify(userData));
  };

  const updateUser = (updated) => {
    const merged = { ...user, ...updated };
    setUser(merged);
    localStorage.setItem('campussplit_user', JSON.stringify(merged));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, updateUser, setAuthSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
