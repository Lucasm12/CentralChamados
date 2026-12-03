import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PlusIcon, SearchIcon, TicketIcon } from 'lucide-react';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Pagination } from '@/components/tickets/Pagination';
import { TicketCard } from '@/components/tickets/TicketCard';
import { TicketFormDialog } from '@/components/tickets/TicketFormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Chamados</h1>
          <p className="text-muted-foreground text-sm">
            Cada chamado com os links e as credenciais dos ambientes onde deve
            ser testado.
          </p>
        </div>
        <Button onClick={openNew}>
          <PlusIcon aria-hidden="true" />
          Novo chamado
        </Button>
      </div>

      <div className="grid max-w-md gap-1.5">
        <Label htmlFor="busca-chamados">Buscar</Label>
        <div className="relative">
          <SearchIcon
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            id="busca-chamados"
            type="search"
            className="pl-8"
            placeholder="Número ou título do chamado"
            value={searchText}
            maxLength={100}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
      </div>

      <section
        aria-label="Lista de chamados"
        aria-busy={tickets.isFetching}
        className="grid gap-3"
      >
        {tickets.isPending ? (
          Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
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
    </div>
  );
}
