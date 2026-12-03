export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

/**
 * Lê a configuração do Supabase. Devolve null quando falta alguma variável,
 * para o app mostrar uma tela explicando o que configurar.
 */
export function readSupabaseEnv(): SupabaseEnv | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}
