import { supabase } from '@/lib/supabase';
import { AppError } from '@/lib/errors';
import {
  compareEnvironments,
  withSortedCredentials,
} from '@/lib/sort-environments';
import type { EnvironmentInput, SystemInput } from '@/lib/validation';
import type { System } from '@/types';

const SYSTEM_COLUMNS = `
  id, name, description, repository_url, created_by,
  environments (
    id, system_id, kind, name, url, notes, created_by,
    credentials:environment_credentials ( id, environment_id, label, username, notes, created_by )
  )
`;

const NOT_ALLOWED_TO_DELETE =
  'Só quem cadastrou ou um administrador pode excluir.';

/** Sistemas com os ambientes e as credenciais (sem as senhas), em ordem alfabética. */
export async function listSystems(): Promise<System[]> {
  const { data, error } = await supabase
    .from('systems')
    .select(SYSTEM_COLUMNS)
    .order('name')
    .limit(500)
    .overrideTypes<System[], { merge: false }>();
  if (error) throw error;
  return data.map((system) => ({
    ...system,
    environments: system.environments
      .map(withSortedCredentials)
      .sort(compareEnvironments),
  }));
}

export async function createSystem(input: SystemInput): Promise<void> {
  const { error } = await supabase.from('systems').insert(input);
  if (error) throw error;
}

export async function updateSystem(
  id: string,
  input: SystemInput
): Promise<void> {
  const { error } = await supabase.from('systems').update(input).eq('id', id);
  if (error) throw error;
}

export async function deleteSystem(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('systems')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  // O RLS não devolve erro quando bloqueia: só não exclui nada.
  if (data.length === 0) throw new AppError(NOT_ALLOWED_TO_DELETE);
}

export async function createEnvironment(
  systemId: string,
  input: EnvironmentInput
): Promise<void> {
  const { error } = await supabase
    .from('environments')
    .insert({ ...input, system_id: systemId });
  if (error) throw error;
}

export async function updateEnvironment(
  id: string,
  input: EnvironmentInput
): Promise<void> {
  const { error } = await supabase
    .from('environments')
    .update(input)
    .eq('id', id);
  if (error) throw error;
}

export async function deleteEnvironment(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('environments')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (data.length === 0) throw new AppError(NOT_ALLOWED_TO_DELETE);
}
