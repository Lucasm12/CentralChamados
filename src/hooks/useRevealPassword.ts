import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { REVEAL_TIMEOUT_MS } from '@/lib/constants';
import { toFriendlyError } from '@/lib/errors';
import { revealPassword } from '@/services/credentials';
import { useCopyToClipboard } from './useCopyToClipboard';

/**
 * Mostra e copia a senha de uma credencial.
 *
 * A senha fica só no estado deste componente (fora do cache de consultas) e é
 * escondida sozinha depois de REVEAL_TIMEOUT_MS. Cada busca no cofre fica
 * registrada na auditoria do banco.
 */
export function useRevealPassword(credentialId: string) {
  const [password, setPassword] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const copyToClipboard = useCopyToClipboard();

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setPassword(null);
  }, []);

  // Esconde ao trocar de credencial e ao sair da tela.
  useEffect(() => hide, [credentialId, hide]);

  const fetchPassword = useCallback(async () => {
    setIsLoading(true);
    try {
      return await revealPassword(credentialId);
    } catch (error) {
      toast.error(toFriendlyError(error).message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [credentialId]);

  const reveal = useCallback(async () => {
    const value = await fetchPassword();
    if (value === null) return;
    setPassword(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPassword(null), REVEAL_TIMEOUT_MS);
  }, [fetchPassword]);

  /** Copia sem precisar mostrar a senha na tela. */
  const copy = useCallback(async () => {
    const value = password ?? (await fetchPassword());
    if (value !== null) await copyToClipboard(value, 'Senha copiada.');
  }, [password, fetchPassword, copyToClipboard]);

  return { password, isLoading, reveal, hide, copy };
}
