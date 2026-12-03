'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { User } from 'firebase/auth';
import {
  subscribeToAuthChanges,
  resolveUserSession,
  signOutUser,
} from '@/lib/auth/authService';
import {
  resolveRoleRedirect,
  type AppEnvironment,
} from '@/lib/auth/roleRouting';
import { SplashScreen } from '@/components/SplashScreen';
import type { UserProfile } from '@/types/auth';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PUBLIC_ROUTES = ['/login'];

interface AuthProviderProps {
  children: React.ReactNode;
  appEnv?: AppEnvironment;
}

export function AuthProvider({
  children,
  appEnv = 'admin',
}: AuthProviderProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges(async (user) => {
      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const userProfile = await resolveUserSession(user);
        setProfile(userProfile);
      } catch (error) {
        console.error('Erro ao carregar perfil do usuário:', error);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (loading) return;

    const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

    if (!firebaseUser || !profile) {
      if (!isPublicRoute) {
        router.replace('/login');
      }
      return;
    }

    const decision = resolveRoleRedirect(profile.role, appEnv);

    if (!decision.allowed) {
      if (decision.targetType === 'external') {
        window.location.href = decision.destination;
      } else {
        router.replace(decision.destination);
      }
      return;
    }

    if (isPublicRoute) {
      router.replace(decision.destination);
    }
  }, [loading, firebaseUser, profile, pathname, router, appEnv]);

  if (loading) {
    return <SplashScreen />;
  }

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        signOut: signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}
