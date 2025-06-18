import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { apiRequest } from '../services/api';

WebBrowser.maybeCompleteAuthSession();

interface User {
  id: string;
  email: string;
  displayName: string;
  profileImageUrl?: string;
  plan: 'explorer' | 'traveler' | 'pro';
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const discovery = {
    authorizationEndpoint: 'https://purvice.com/api/login',
    tokenEndpoint: 'https://purvice.com/api/callback',
  };

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: 'purvice-mobile-app',
      scopes: ['openid', 'email', 'profile'],
      redirectUri: AuthSession.makeRedirectUri({
        scheme: 'purvice',
        path: '/auth'
      }),
    },
    discovery
  );

  useEffect(() => {
    checkAuthStatus();
  }, []);

  useEffect(() => {
    if (response?.type === 'success') {
      handleAuthSuccess(response.params);
    }
  }, [response]);

  const checkAuthStatus = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        await refreshUser();
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuthSuccess = async (params: any) => {
    try {
      if (params.access_token) {
        await AsyncStorage.setItem('authToken', params.access_token);
        await refreshUser();
      }
    } catch (error) {
      console.error('Auth success handling failed:', error);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      setIsLoading(true);
      const response = await fetch('https://purvice.com/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        throw new Error('Login failed');
      }

      const data = await response.json();
      await AsyncStorage.setItem('authToken', data.token);
      setUser(data.user);
    } catch (error) {
      console.error('Sign in failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    try {
      setIsLoading(true);
      await promptAsync();
    } catch (error) {
      console.error('Google sign in failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async () => {
    try {
      await AsyncStorage.removeItem('authToken');
      setUser(null);
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const refreshUser = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (!token) {
        return;
      }

      const userData = await apiRequest('/api/auth/user', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setUser(userData);
    } catch (error) {
      console.error('User refresh failed:', error);
      await AsyncStorage.removeItem('authToken');
      setUser(null);
    }
  };

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    signIn,
    signInWithGoogle,
    signOut,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}