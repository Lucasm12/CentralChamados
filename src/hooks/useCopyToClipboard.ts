import { useCallback } from 'react';
import { toast } from 'sonner';

/** Copia o texto e avisa com um toast. */
export function useCopyToClipboard() {
  return useCallback(async (text: string, successMessage = 'Link copiado.') => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
    } catch {
      toast.error(
        'Não foi possível copiar. Selecione o texto e copie manualmente.'
      );
    }
  }, []);
}
