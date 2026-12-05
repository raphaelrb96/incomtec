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
  isAuthModalOpen: boolean;
  openAuthModal: (pendingAction?: () => void) => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_ROUTES = ['/entrar', '/cadastro', '/recuperar-senha', '/login'];
const PRIVATE_ROUTES = [
  '/perfil',
  '/cotacoes',
  '/favoritos',
  '/carrinho',
  '/checkout',
  '/carteira',
  '/pedidos',
];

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
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  const openAuthModal = (action?: () => void) => {
    setPendingAction(() => action ?? null);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
    setPendingAction(null);
  };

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

    const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));
    const isPrivateRoute = PRIVATE_ROUTES.some((route) =>
      pathname.startsWith(route)
    );

    if (!firebaseUser || !profile) {
      if (isPrivateRoute) {
        router.replace('/entrar');
      }
      return;
    }

    if (isAuthModalOpen) {
      setIsAuthModalOpen(false);
      if (pendingAction) {
        pendingAction();
        setPendingAction(null);
      }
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

    if (isAuthRoute) {
      router.replace(decision.destination);
    }
  }, [loading, firebaseUser, profile, pathname, router, appEnv, isAuthModalOpen, pendingAction]);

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
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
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
