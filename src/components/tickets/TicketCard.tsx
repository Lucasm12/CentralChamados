import {
  EllipsisVerticalIcon,
  HashIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { KindBadge } from '@/components/common/KindBadge';
import { KIND_STYLE } from '@/components/common/kind-style';
import { LinkWithCopy } from '@/components/common/LinkWithCopy';
import { CredentialList } from '@/components/credentials/CredentialItem';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDateTime, formatRelative } from '@/lib/format-date';
import { cn } from '@/lib/utils';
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
  const count = ticket.environments.length;

  return (
    <article className="bg-card rounded-2xl border shadow-sm transition-shadow hover:shadow-md">
      <header className="flex items-start justify-between gap-3 p-4 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-primary/10 text-primary inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 font-mono text-xs font-semibold">
              <HashIcon className="size-3" aria-hidden="true" />
              {ticket.code}
            </span>
            {count > 0 && (
              <span className="text-muted-foreground text-xs">
                {count} {count === 1 ? 'ambiente' : 'ambientes'}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-base leading-snug font-semibold break-words sm:text-lg">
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

      {count === 0 ? (
        <p className="text-muted-foreground mx-4 mb-4 rounded-xl border border-dashed p-4 text-sm sm:mx-5">
          Nenhum ambiente vinculado. Edite o chamado para escolher.
        </p>
      ) : (
        <ul
          className="grid items-start gap-3 px-4 pb-4 sm:px-5 sm:pb-5 md:grid-cols-2"
          aria-label={`Ambientes do chamado ${ticket.code}`}
        >
          {ticket.environments.map((env) => (
            <LinkedEnvironmentItem key={env.id} environment={env} />
          ))}
        </ul>
      )}

      <footer className="text-muted-foreground flex items-center gap-2 border-t px-4 py-3 text-xs sm:px-5">
        <Avatar name={ticket.creator?.name} className="size-6 text-[0.6rem]" />
        <p className="min-w-0">
          Cadastrado por{' '}
          <span className="text-foreground font-medium">
            {ticket.creator?.name ?? '—'}
          </span>{' '}
          · atualizado{' '}
          <time
            dateTime={ticket.last_activity_at}
            title={formatDateTime(ticket.last_activity_at)}
          >
            {formatRelative(ticket.last_activity_at)}
          </time>
          {ticket.updater && ` por ${ticket.updater.name}`}
        </p>
      </footer>
    </article>
  );
}

function LinkedEnvironmentItem({
  environment: env,
}: {
  environment: LinkedEnvironment;
}) {
  const style = KIND_STYLE[env.kind];
  return (
    <li
      className={cn(
        'grid min-w-0 content-start gap-3 rounded-xl border border-l-4 p-3 sm:p-4',
        style.surface
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <KindBadge kind={env.kind} />
          <span className="font-semibold">{env.system?.name}</span>
          <span className="text-muted-foreground" aria-hidden="true">
            ·
          </span>
          <span className="min-w-0 break-words">{env.name}</span>
        </div>
        <LinkWithCopy
          label={`${env.name} (${style.label})`}
          url={env.url}
          className="mt-1"
        />
        {env.notes && (
          <p className="text-muted-foreground mt-0.5 text-xs break-words whitespace-pre-wrap">
            {env.notes}
          </p>
        )}
      </div>
      <CredentialList
        credentials={env.credentials}
        context={`${[env.system?.name, env.name].filter(Boolean).join(' ')}, ${style.label}`}
      />
    </li>
  );
}
