import { supabase } from '@/lib/supabase';
import { PAGE_SIZE } from '@/lib/constants';
import { AppError } from '@/lib/errors';
import { sanitizeSearch } from '@/lib/search';
import {
  compareLinkedEnvironments,
  withSortedCredentials,
} from '@/lib/sort-environments';
import type { TicketInput } from '@/lib/validation';
import type { LinkedEnvironment, NamedRef, Page, Ticket } from '@/types';

const CREDENTIAL_COLUMNS =
  'id, environment_id, label, username, notes, created_by';

const TICKET_COLUMNS = `
  id, code, title, created_by, created_at, last_activity_at,
  creator:profiles!tickets_created_by_fkey ( id, name ),
  updater:profiles!tickets_updated_by_fkey ( id, name ),
  links:ticket_environments (
    environment:environments (
      id, system_id, kind, name, url, notes, created_by,
      system:systems ( id, name ),
      credentials:environment_credentials ( ${CREDENTIAL_COLUMNS} )
    )
  )
`;

interface TicketRow extends Omit<Ticket, 'environments'> {
  links: { environment: LinkedEnvironment | null }[];
  creator: NamedRef | null;
}

function toTicket({ links, ...row }: TicketRow): Ticket {
  const environments = links
    .map((link) => link.environment)
    .filter((env): env is LinkedEnvironment => env !== null)
    .map(withSortedCredentials)
    .sort(compareLinkedEnvironments);
  return { ...row, environments };
}

/** Chamados do mais recentemente movimentado para o mais antigo. */
export async function listTickets(
  search: string,
  page: number
): Promise<Page<Ticket>> {
  const from = (page - 1) * PAGE_SIZE;
  let query = supabase
    .from('tickets')
    .select(TICKET_COLUMNS, { count: 'exact' })
    .order('last_activity_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  const term = sanitizeSearch(search);
  if (term) {
    query = query.or(`code.ilike.*${term}*,title.ilike.*${term}*`);
  }

  // Sem os tipos gerados do banco, o supabase-js trata relações embutidas como lista;
  // as relações "para um" (FK do lado de quem embute) chegam como objeto.
  const { data, error, count } = await query.overrideTypes<
    TicketRow[],
    { merge: false }
  >();
  if (error) throw error;
  return { items: data.map(toTicket), total: count ?? 0 };
}

/** Cria ou altera o chamado e troca os ambientes vinculados numa transação só. */
export async function saveTicket(
  id: string | undefined,
  input: TicketInput
): Promise<void> {
  const { error } = await supabase.rpc('save_ticket', {
    p_id: id ?? null,
    p_code: input.code,
    p_title: input.title,
    p_environment_ids: input.environment_ids,
  });
  if (error) throw error;
}

export async function deleteTicket(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('tickets')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  // O RLS não devolve erro quando bloqueia: só não exclui nada.
  if (data.length === 0) {
    throw new AppError('Só quem cadastrou ou um administrador pode excluir.');
  }
}
