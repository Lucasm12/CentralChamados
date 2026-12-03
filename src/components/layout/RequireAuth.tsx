import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { FullPageSpinner } from './FullPageSpinner';

/** Só mostra o conteúdo para quem está logado; os demais vão para o login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullPageSpinner />;

  if (!session) {
    return <Navigate to="/entrar" replace state={{ from: location }} />;
  }

  return children;
}
