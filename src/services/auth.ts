import { supabase } from '@/lib/supabase';
import { AppError } from '@/lib/errors';
import type { Profile } from '@/types';

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  // scope 'local': encerra esta sessão; as de outros aparelhos continuam.
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, role')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return data;
}

export async function updateProfileName(
  userId: string,
  name: string
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ name })
    .eq('id', userId);
  if (error) throw error;
}

/**
 * Troca a senha pedindo a senha atual de novo, e depois encerra as sessões
 * abertas em outros aparelhos.
 */
export async function changePassword(
  email: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const check = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (check.error) {
    throw new AppError('A senha atual está incorreta.', 'currentPassword');
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    if (error.code === 'weak_password') {
      throw new AppError(
        'Senha fraca. Use uma senha maior, misturando letras, números e símbolos.',
        'newPassword'
      );
    }
    throw error;
  }

  await supabase.auth.signOut({ scope: 'others' });
}
