import { supabase } from '@/lib/supabase';
import { AppError } from '@/lib/errors';
import type { CredentialInput } from '@/lib/validation';

// Criar, alterar e revelar passam por funções do banco: a senha fica no Supabase Vault
// e o app nunca lê a tabela de segredos.

export async function createCredential(
  environmentId: string,
  input: CredentialInput
): Promise<void> {
  const { error } = await supabase.rpc('create_credential', {
    p_environment_id: environmentId,
    p_label: input.label,
    p_username: input.username,
    p_password: input.password,
    p_notes: input.notes,
  });
  if (error) throw error;
}

/** Senha em branco mantém a senha atual. */
export async function updateCredential(
  id: string,
  input: CredentialInput
): Promise<void> {
  const { error } = await supabase.rpc('update_credential', {
    p_id: id,
    p_label: input.label,
    p_username: input.username,
    p_password: input.password === '' ? null : input.password,
    p_notes: input.notes,
  });
  if (error) throw error;
}

export async function deleteCredential(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('environment_credentials')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (data.length === 0) {
    throw new AppError('Só quem cadastrou ou um administrador pode excluir.');
  }
}

/** Busca a senha no cofre. Cada chamada fica registrada na auditoria. */
export async function revealPassword(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('reveal_credential_password', {
    p_id: id,
  });
  if (error) throw error;
  if (typeof data !== 'string') throw new AppError('Senha não encontrada.');
  return data;
}
