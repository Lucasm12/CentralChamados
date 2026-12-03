import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getProfile, signOut as signOutService } from '@/services/auth';
import type { Profile } from '@/types';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  /** true enquanto descobre se há sessão salva. */
  isLoading: boolean;
  isAdmin: boolean;
  reloadProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setIsLoading(false);
      if (!newSession) {
        setProfile(null);
        queryClient.clear();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const reloadProfile = useCallback(async () => {
    if (!userId) return;
    setProfile(await getProfile(userId));
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let isCurrent = true;
    getProfile(userId)
      .then((loaded) => {
        if (isCurrent) setProfile(loaded);
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      isCurrent = false;
    };
  }, [userId]);

  const signOut = useCallback(async () => {
    await signOutService();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      profile,
      isLoading,
      isAdmin: profile?.role === 'admin',
      reloadProfile,
      signOut,
    }),
    [session, profile, isLoading, reloadProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook do mesmo contexto
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context)
    throw new Error('useAuth precisa estar dentro de AuthProvider.');
  return context;
}
