import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { AuthContextType, AuthProviderProps, UserProfile } from '../types/auth';

type StoredUserProfile = {
  id?: string;
  displayName?: string;
  username?: string;
  name?: string;
  email?: string;
  location?: string;
  projectCount?: number;
  avatar?: string;
  createdAt?: string;
};

const AuthContext = createContext<AuthContextType | null>(null);

function mapStoredProfileToUser(profile: StoredUserProfile): UserProfile | null {
  if (!profile.id) return null;

  const displayName = profile.displayName || profile.name || profile.username || 'Author';
  return {
    id: profile.id,
    name: displayName,
    username: profile.username,
    email: profile.email,
    location: profile.location,
    projectCount: profile.projectCount,
    avatar: profile.avatar,
    createdAt: profile.createdAt
  };
}

async function loadStartupUserProfile(): Promise<UserProfile | null> {
  try {
    const result = await window.api?.loadUserProfile?.();
    if (result?.success && result.profile) {
      return mapStoredProfileToUser(result.profile as StoredUserProfile);
    }
  } catch (err) {
    console.error('Failed to load startup user profile:', err);
  }
  return null;
}

export function AuthProvider({ children }: AuthProviderProps): React.JSX.Element {
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  const setUser = useCallback((nextUser: UserProfile | null): void => {
    setUserState(nextUser);
    setAuthenticated(Boolean(nextUser));
    setEmail(nextUser?.email || null);
  }, []);

  const checkAuth = useCallback(async (): Promise<void> => {
    const loadedUser = await loadStartupUserProfile();
    setUser(loadedUser);
  }, [setUser]);

  useEffect(() => {
    let active = true;

    void loadStartupUserProfile().then((loadedUser) => {
      if (active) {
        setUser(loadedUser);
      }
    });

    return () => {
      active = false;
    };
  }, [setUser]);

  const setAuthenticatedUser = useCallback(async (): Promise<void> => {
    await checkAuth();
  }, [checkAuth]);

  const logout = useCallback(async (): Promise<void> => {
    setUser(null);
  }, [setUser]);

  return (
    <AuthContext.Provider
      value={{ authenticated, user, checkAuth, setAuthenticatedUser, setUser, logout, email }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
