import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ASYNC_STORE_KEYS } from '@/constants/config';
import { registerUnauthorizedListener } from '@/services/apiClient';
import {
  checkApiHealth,
  getCurrentUser,
  loginDemoConsultantAccount,
  loginUser,
  logoutUserOnServer,
  registerUser,
  resetUserPassword,
  updateCurrentUserProfile,
} from '@/services/authService';
import { clearUserQueryCache, hydrateUserQueryCache } from '@/services/queryClient';
import { clearStoredSession, readStoredSession } from '@/services/sessionStorage';
import { User, UserRole } from '@/types';
import { requestAppPermissionsOnce } from '@/utils/permissions';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  hasSeenOnboarding: boolean;
  preferredConsultant: User | null;
  setPreferredConsultant: (consultant: User | null) => void;
  pendingDraftThought: string;
  setPendingDraftThought: (text: string) => void;
  completeOnboarding: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<any>;
  register: (userData: any) => Promise<any>;
  loginDemoConsultant: () => Promise<any>;
  resetPassword: (payload: { email: string; mobile: string; newPassword: string }) => Promise<any>;
  updateProfile: (updates: Record<string, any>) => Promise<User | null>;
  refreshUser: () => Promise<User | null>;
  logout: (reason?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  role: 'client',
  isAuthenticated: false,
  isAuthLoading: true,
  hasSeenOnboarding: false,
  preferredConsultant: null,
  setPreferredConsultant: () => {},
  pendingDraftThought: '',
  setPendingDraftThought: () => {},
  completeOnboarding: async () => {},
  login: async () => ({ success: false }),
  register: async () => ({ success: false }),
  loginDemoConsultant: async () => ({ success: false }),
  resetPassword: async () => ({ success: false }),
  updateProfile: async () => null,
  refreshUser: async () => null,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [preferredConsultant, setPreferredConsultant] = useState<User | null>(null);
  const [pendingDraftThought, setPendingDraftThought] = useState('');
  const isLoggingOutRef = useRef(false);

  const isAuthenticated = Boolean(user?.id);
  const role: UserRole = user?.role || 'client';

  const logout = useCallback(
    async (reason = 'manual_logout') => {
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;
      try {
        const uid = user?.id;
        setUser(null);
        setPreferredConsultant(null);
        await clearUserQueryCache(uid);
        await logoutUserOnServer(reason);
        if (reason === 'manual_logout') {
          showToast('Signed Out', 'You have been signed out successfully.', 'info');
        }
      } finally {
        isLoggingOutRef.current = false;
      }
    },
    [showToast, user?.id]
  );

  useEffect(() => {
    registerUnauthorizedListener(({ message }) => {
      logout('unauthorized_401');
      showToast('Session Expired', message || 'Please sign in again to continue.', 'warning');
    });
    return () => registerUnauthorizedListener(null);
  }, [logout, showToast]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      checkApiHealth().catch(() => {});

      try {
        const [onboardingFlag, session] = await Promise.all([
          AsyncStorage.getItem(ASYNC_STORE_KEYS.ONBOARDING_SEEN).catch(() => null),
          readStoredSession(),
        ]);

        if (!cancelled) {
          setHasSeenOnboarding(onboardingFlag === 'true');
        }

        if (session?.token) {
          if (session.userId) {
            await hydrateUserQueryCache(session.userId);
          }
          const { user: restoredUser, authError } = await getCurrentUser();
          if (cancelled) return;
          if (restoredUser) {
            await hydrateUserQueryCache(restoredUser.id);
            setUser(restoredUser);
            requestAppPermissionsOnce().catch(() => {});
          } else if (authError) {
            await clearStoredSession(true);
            showToast(
              'Session Expired',
              authError.message || 'Please sign in again to continue.',
              'warning'
            );
          }
        }
      } catch {
        // Silent bootstrap fallback
      } finally {
        if (!cancelled) setIsAuthLoading(false);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const completeOnboarding = useCallback(async () => {
    setHasSeenOnboarding(true);
    await AsyncStorage.setItem(ASYNC_STORE_KEYS.ONBOARDING_SEEN, 'true').catch(() => {});
  }, []);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const res = await loginUser(identifier, password);
      if (res.success && res.user) {
        await hydrateUserQueryCache(res.user.id);
        setUser(res.user);
        showToast('Welcome Back', `Signed in successfully as ${res.user.name}.`, 'success');
        requestAppPermissionsOnce(true).catch(() => {});
      }
      return res;
    },
    [showToast]
  );

  const register = useCallback(
    async (userData: any) => {
      const res = await registerUser(userData);
      if (res.success && res.user) {
        await hydrateUserQueryCache(res.user.id);
        setUser(res.user);
        showToast('Account Created!', `Welcome to OverThink, ${res.user.name}!`, 'success');
        requestAppPermissionsOnce(true).catch(() => {});
      }
      return res;
    },
    [showToast]
  );

  const loginDemoConsultant = useCallback(async () => {
    const res = await loginDemoConsultantAccount();
    if (res.success && res.user) {
      setUser(res.user);
      showToast(
        'Demo Consultant Ready',
        'Signed in directly to Consultant Workspace (exam skipped for demo).',
        'success'
      );
      requestAppPermissionsOnce(true).catch(() => {});
    }
    return res;
  }, [showToast]);

  const resetPassword = useCallback(
    (payload: { email: string; mobile: string; newPassword: string }) =>
      resetUserPassword(payload),
    []
  );

  const updateProfile = useCallback(
    async (updates: Record<string, any>) => {
      try {
        const updated = await updateCurrentUserProfile(updates);
        if (updated) {
          setUser(updated);
          showToast('Profile Saved', 'Profile details have been permanently saved.', 'success');
        }
        return updated;
      } catch (err: any) {
        showToast('Update Failed', err.message || 'Could not update profile.', 'error');
        return null;
      }
    },
    [showToast]
  );

  const refreshUser = useCallback(async () => {
    const { user: fresh } = await getCurrentUser();
    if (fresh) setUser(fresh);
    return fresh;
  }, []);

  const value = useMemo(
    () => ({
      user,
      role,
      isAuthenticated,
      isAuthLoading,
      hasSeenOnboarding,
      preferredConsultant,
      setPreferredConsultant,
      pendingDraftThought,
      setPendingDraftThought,
      completeOnboarding,
      login,
      register,
      loginDemoConsultant,
      resetPassword,
      updateProfile,
      refreshUser,
      logout,
    }),
    [
      user,
      role,
      isAuthenticated,
      isAuthLoading,
      hasSeenOnboarding,
      preferredConsultant,
      pendingDraftThought,
      completeOnboarding,
      login,
      register,
      loginDemoConsultant,
      resetPassword,
      updateProfile,
      refreshUser,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
