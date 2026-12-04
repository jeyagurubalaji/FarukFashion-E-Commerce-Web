import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('ff_token');
    localStorage.removeItem('ff_user');
    setUser(null);
  }, []);

  const setSession = useCallback((token, userData) => {
    if (token) {
      localStorage.setItem('ff_token', token);
    }
    if (userData) {
      localStorage.setItem('ff_user', JSON.stringify(userData));
      setUser(userData);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('ff_token');
    const saved = localStorage.getItem('ff_user');
    if (token && saved) {
      try {
        setUser(JSON.parse(saved));
      } catch {
        localStorage.removeItem('ff_user');
      }
      authAPI.me()
        .then((res) => {
          const currentUser = res.data?.user || res.data;
          setUser(currentUser);
          localStorage.setItem('ff_user', JSON.stringify(currentUser));
        })
        .catch(() => logout())
        .finally(() => setLoading(false));
    } else if (token) {
      authAPI.me()
        .then((res) => {
          const currentUser = res.data?.user || res.data;
          setUser(currentUser);
          localStorage.setItem('ff_user', JSON.stringify(currentUser));
        })
        .catch(() => logout())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [logout]);

  const login = async (emailOrPhone, password) => {
    const res = await authAPI.login({ emailOrPhone, password });
    const token = res.data?.token || res.data?.accessToken;
    const userData = res.data?.user || res.data;
    setSession(token, userData);
    return userData;
  };

  const register = async (data) => {
    const res = await authAPI.register(data);
    const token = res.data?.token || res.data?.accessToken;
    const userData = res.data?.user || res.data;
    setSession(token, userData);
    return userData;
  };

  const updateProfile = async (data) => {
    const res = await authAPI.updateProfile(data);
    const updatedUser = res.data?.user || res.data;
    setUser(updatedUser);
    localStorage.setItem('ff_user', JSON.stringify(updatedUser));
    return updatedUser;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateProfile,
        setSession,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);