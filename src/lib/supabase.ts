import { createClient } from '@supabase/supabase-js';
import { readSupabaseEnv } from './env';

const env = readSupabaseEnv();

if (!env) {
  // main.tsx só carrega o app depois de conferir as variáveis.
  throw new Error('Supabase não configurado.');
}

// A sessão fica no localStorage (padrão do supabase-js para SPA).
// Risco e mitigação registrados em SEGURANCA.md.
export const supabase = createClient(env.url, env.publishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
