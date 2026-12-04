import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PlusIcon, SearchIcon, TicketIcon } from 'lucide-react';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { SearchField } from '@/components/common/SearchField';
import { PageActionButton, PageLayout } from '@/components/layout/PageLayout';
import { Pagination } from '@/components/tickets/Pagination';
import { TicketCard } from '@/components/tickets/TicketCard';
import { TicketFormDialog } from '@/components/tickets/TicketFormDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSystems } from '@/hooks/useSystems';
import { useDeleteTicket, useTickets } from '@/hooks/useTickets';
import { PAGE_SIZE } from '@/lib/constants';
import type { Ticket } from '@/types';

// Nomes na URL em português, porque o link é compartilhado entre a equipe.
const SEARCH_PARAM = 'busca';
const PAGE_PARAM = 'pagina';

function readPage(params: URLSearchParams): number {
  const page = Number.parseInt(params.get(PAGE_PARAM) ?? '1', 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export default function TicketsPage() {
  const { session, isAdmin } = useAuth();
  const userId = session?.user.id ?? '';
  const [params, setParams] = useSearchParams();
  const search = params.get(SEARCH_PARAM) ?? '';
  const page = readPage(params);

  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebouncedValue(searchText.trim());

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Ticket | null>(null);
  const [deleting, setDeleting] = useState<Ticket | null>(null);

  const tickets = useTickets(search, page);
  const systems = useSystems();
  const deleteTicket = useDeleteTicket();

  // A busca digitada vai para a URL e volta para a primeira página.
  useEffect(() => {
    setParams(
      (current) => {
        if (debouncedSearch === (current.get(SEARCH_PARAM) ?? '')) {
          return current;
        }
        const next = new URLSearchParams(current);
        if (debouncedSearch) next.set(SEARCH_PARAM, debouncedSearch);
        else next.delete(SEARCH_PARAM);
        next.delete(PAGE_PARAM);
        return next;
      },
      { replace: true }
    );
  }, [debouncedSearch, setParams]);

  function goToPage(nextPage: number) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set(PAGE_PARAM, String(nextPage));
        return next;
      },
      { replace: true }
    );
    window.scrollTo({ top: 0 });
  }

  function clearSearch() {
    setSearchText('');
    setParams({}, { replace: true });
  }

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(ticket: Ticket) {
    setEditing(ticket);
    setFormOpen(true);
  }

  return (
    <PageLayout
      icon={TicketIcon}
      title="Chamados"
      description="Cada chamado com os links e as credenciais dos ambientes onde deve ser testado."
      action={
        <PageActionButton onClick={openNew}>
          <PlusIcon aria-hidden="true" />
          Novo chamado
        </PageActionButton>
      }
      toolbar={
        <SearchField
          id="busca-chamados"
          value={searchText}
          placeholder="Número ou título do chamado"
          onChange={setSearchText}
        />
      }
    >
      <section
        aria-label="Lista de chamados"
        aria-busy={tickets.isFetching}
        className="grid gap-3"
      >
        {tickets.isPending ? (
          Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-48 rounded-2xl bg-white shadow-sm" />
          ))
        ) : tickets.isError ? (
          <ErrorState error={tickets.error} onRetry={() => tickets.refetch()} />
        ) : tickets.data.items.length === 0 ? (
          search ? (
            <EmptyState
              icon={<SearchIcon className="size-6" />}
              title="Nenhum chamado encontrado com essa busca"
              action={
                <Button variant="outline" onClick={clearSearch}>
                  Limpar busca
                </Button>
              }
            />
          ) : page > 1 ? (
            <EmptyState
              icon={<TicketIcon className="size-6" />}
              title="Esta página está vazia"
              action={
                <Button variant="outline" onClick={() => goToPage(1)}>
                  Ir para a primeira página
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<TicketIcon className="size-6" />}
              title="Nenhum chamado cadastrado ainda"
              description="Cadastre o número do chamado e escolha os ambientes de homologação e produção onde ele deve ser testado."
              action={
                <Button onClick={openNew}>
                  <PlusIcon aria-hidden="true" />
                  Cadastrar chamado
                </Button>
              }
            />
          )
        ) : (
          <>
            {tickets.data.items.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                canDelete={isAdmin || ticket.created_by === userId}
                onEdit={openEdit}
                onDelete={setDeleting}
              />
            ))}
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={tickets.data.total}
              onPageChange={goToPage}
            />
          </>
        )}
      </section>

      <TicketFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        ticket={editing}
        systems={systems.data ?? []}
        isLoadingSystems={systems.isPending}
      />

      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Excluir o chamado ${deleting?.code ?? ''}?`}
        description="O chamado e os vínculos com os ambientes serão excluídos. Os ambientes e as senhas continuam cadastrados."
        successMessage="Chamado excluído."
        onConfirm={() => deleteTicket.mutateAsync(deleting!.id)}
      />
    </PageLayout>
  );
}
