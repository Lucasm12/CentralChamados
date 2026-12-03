import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { KindBadge } from '@/components/common/KindBadge';
import { LinkWithCopy } from '@/components/common/LinkWithCopy';
import { CredentialList } from '@/components/credentials/CredentialItem';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ENVIRONMENT_KIND_LABEL } from '@/lib/constants';
import { formatDateTime, formatRelative } from '@/lib/format-date';
import type { LinkedEnvironment, Ticket } from '@/types';

interface TicketCardProps {
  ticket: Ticket;
  canDelete: boolean;
  onEdit: (ticket: Ticket) => void;
  onDelete: (ticket: Ticket) => void;
}

export function TicketCard({
  ticket,
  canDelete,
  onEdit,
  onDelete,
}: TicketCardProps) {
  return (
    <article className="bg-card rounded-xl border shadow-xs">
      <header className="flex items-start justify-between gap-3 p-4 pb-3">
        <div className="min-w-0">
          <p className="font-mono text-sm font-semibold">{ticket.code}</p>
          <h2 className="mt-0.5 leading-snug font-medium break-words">
            {ticket.title}
          </h2>
        </div>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Ações do chamado ${ticket.code}`}
            >
              <EllipsisVerticalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onEdit(ticket)}>
              <PencilIcon aria-hidden="true" />
              Editar
            </DropdownMenuItem>
            {canDelete && (
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => onDelete(ticket)}
              >
                <Trash2Icon aria-hidden="true" />
                Excluir
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {ticket.environments.length === 0 ? (
        <p className="text-muted-foreground border-t px-4 py-3 text-sm italic">
          Nenhum ambiente vinculado. Edite o chamado para escolher.
        </p>
      ) : (
        <ul
          className="grid gap-px border-t bg-border md:grid-cols-2"
          aria-label={`Ambientes do chamado ${ticket.code}`}
        >
          {ticket.environments.map((env) => (
            <LinkedEnvironmentItem key={env.id} environment={env} />
          ))}
          {/* Completa a grade de duas colunas para não sobrar fundo cinza. */}
          {ticket.environments.length % 2 === 1 && (
            <li className="bg-card hidden md:block" aria-hidden="true" />
          )}
        </ul>
      )}

      <p className="text-muted-foreground border-t px-4 py-3 text-xs">
        Cadastrado por {ticket.creator?.name ?? '—'} · Atualizado{' '}
        <time
          dateTime={ticket.last_activity_at}
          title={formatDateTime(ticket.last_activity_at)}
        >
          {formatRelative(ticket.last_activity_at)}
        </time>
        {ticket.updater && ` por ${ticket.updater.name}`}
      </p>
    </article>
  );
}

function LinkedEnvironmentItem({
  environment: env,
}: {
  environment: LinkedEnvironment;
}) {
  const kindLabel = ENVIRONMENT_KIND_LABEL[env.kind];
  return (
    <li className="bg-card grid min-w-0 content-start gap-2 p-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <KindBadge kind={env.kind} />
          <span className="font-medium">{env.system?.name}</span>
          <span className="text-muted-foreground" aria-hidden="true">
            ·
          </span>
          <span className="min-w-0 break-words">{env.name}</span>
        </div>
        <LinkWithCopy label={`${env.name} (${kindLabel})`} url={env.url} />
        {env.notes && (
          <p className="text-muted-foreground mt-0.5 text-xs break-words whitespace-pre-wrap">
            {env.notes}
          </p>
        )}
      </div>
      <CredentialList
        credentials={env.credentials}
        context={`${[env.system?.name, env.name].filter(Boolean).join(' ')}, ${kindLabel}`}
      />
    </li>
  );
}
