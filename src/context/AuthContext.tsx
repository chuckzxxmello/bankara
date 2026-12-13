import { apiFetch } from '../apiFetch';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface AuthState {
  isAuthenticated: boolean;
  email: string | null;
  email_verified: boolean;
  is_owner: boolean;
  isLoading: boolean;
}

interface AuthContextType extends AuthState {
  login: (email: string, email_verified?: boolean, is_owner?: boolean) => void;
  logout: () => void;
  verifyEmail: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>({
    isAuthenticated: false,
    email: null,
    email_verified: true,
    is_owner: false,
    isLoading: true,
  });

  const refreshProfile = async () => {
    try {
      const res = await apiFetch('/api/auth/profile', {
        credentials: 'same-origin'
      });
      if (res.ok) {
        const data = await res.json();
        setAuthState({
          isAuthenticated: true,
          email: data.email,
          email_verified: data.email_verified,
          is_owner: data.is_owner === true,
          isLoading: false,
        });
        return;
      }
    } catch (e) {
      console.error("Failed to fetch profile", e);
    }
    setAuthState(prev => ({ ...prev, isAuthenticated: false, is_owner: false, isLoading: false }));
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = (email: string, email_verified: boolean = true, is_owner: boolean = false) => {
    setAuthState({
      isAuthenticated: true,
      email,
      email_verified,
      is_owner,
      isLoading: false,
    });
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin'
      });
    } catch (e) {
      // Ignore network errors during logout
    }
    setAuthState({
      isAuthenticated: false,
      email: null,
      email_verified: false,
      is_owner: false,
      isLoading: false,
    });
  };

  const verifyEmail = useCallback(() => {
    setAuthState(prev => ({ ...prev, email_verified: true }));
  }, []);

  return (
    <AuthContext.Provider value={{ ...authState, login, logout, verifyEmail, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
