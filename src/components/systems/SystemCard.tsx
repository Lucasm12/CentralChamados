import {
  EllipsisVerticalIcon,
  GitBranchIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { LinkWithCopy } from '@/components/common/LinkWithCopy';
import { CredentialList } from '@/components/credentials/CredentialItem';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ENVIRONMENT_KINDS } from '@/lib/constants';
import { isHttpUrl, shortUrl } from '@/lib/url';
import type { Credential, Environment, EnvironmentKind, System } from '@/types';

export interface SystemCardActions {
  canDelete: (createdBy: string) => boolean;
  onEdit: (system: System) => void;
  onDelete: (system: System) => void;
  onAddEnvironment: (system: System, kind: EnvironmentKind) => void;
  onEditEnvironment: (system: System, environment: Environment) => void;
  onDeleteEnvironment: (environment: Environment) => void;
  onAddCredential: (environment: Environment) => void;
  onEditCredential: (environment: Environment, credential: Credential) => void;
  onDeleteCredential: (credential: Credential) => void;
}

interface SystemCardProps extends SystemCardActions {
  system: System;
}

export function SystemCard({ system, ...actions }: SystemCardProps) {
  const { canDelete, onEdit, onDelete, onAddEnvironment } = actions;

  return (
    <article className="bg-card rounded-xl border shadow-xs">
      <header className="flex items-start justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold break-words">{system.name}</h2>
          {system.description && (
            <p className="text-muted-foreground mt-0.5 text-sm break-words">
              {system.description}
            </p>
          )}
          {system.repository_url && isHttpUrl(system.repository_url) && (
            <a
              href={system.repository_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground mt-1 inline-flex min-h-11 items-center gap-1 text-xs md:min-h-6"
            >
              <GitBranchIcon className="size-3.5" aria-hidden="true" />
              {shortUrl(system.repository_url)}
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          )}
        </div>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Ações do sistema ${system.name}`}
            >
              <EllipsisVerticalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() => onAddEnvironment(system, 'homologacao')}
            >
              <PlusIcon aria-hidden="true" />
              Adicionar ambiente
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onEdit(system)}>
              <PencilIcon aria-hidden="true" />
              Editar sistema
            </DropdownMenuItem>
            {canDelete(system.created_by) && (
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => onDelete(system)}
              >
                <Trash2Icon aria-hidden="true" />
                Excluir sistema
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0">
        {ENVIRONMENT_KINDS.map((kind) => {
          const environments = system.environments.filter(
            (env) => env.kind === kind.value
          );
          return (
            <section
              key={kind.value}
              className="min-w-0 p-4"
              aria-label={kind.label}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  {kind.label}
                </h3>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Adicionar ambiente de ${kind.label.toLowerCase()} em ${system.name}`}
                  title="Adicionar ambiente"
                  onClick={() => onAddEnvironment(system, kind.value)}
                >
                  <PlusIcon />
                </Button>
              </div>

              {environments.length === 0 ? (
                <p className="text-muted-foreground mt-1 text-sm italic">
                  Nenhum ambiente cadastrado
                </p>
              ) : (
                <ul className="mt-1 grid gap-5">
                  {environments.map((env) => (
                    <EnvironmentItem
                      key={env.id}
                      system={system}
                      environment={env}
                      kindLabel={kind.label}
                      {...actions}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </article>
  );
}

interface EnvironmentItemProps extends SystemCardActions {
  system: System;
  environment: Environment;
  kindLabel: string;
}

function EnvironmentItem({
  system,
  environment: env,
  kindLabel,
  canDelete,
  onEditEnvironment,
  onDeleteEnvironment,
  onAddCredential,
  onEditCredential,
  onDeleteCredential,
}: EnvironmentItemProps) {
  return (
    <li className="grid min-w-0 gap-2">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium">{env.name}</span>
          <div className="flex shrink-0">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Editar ambiente ${env.name}`}
              title="Editar ambiente"
              onClick={() => onEditEnvironment(system, env)}
            >
              <PencilIcon />
            </Button>
            {canDelete(env.created_by) && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Excluir ambiente ${env.name}`}
                title="Excluir ambiente"
                onClick={() => onDeleteEnvironment(env)}
              >
                <Trash2Icon />
              </Button>
            )}
          </div>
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
        context={`${env.name}, ${kindLabel}`}
        onEdit={(credential) => onEditCredential(env, credential)}
        onDelete={onDeleteCredential}
        canDelete={(credential) => canDelete(credential.created_by)}
      />

      <Button
        variant="outline"
        size="sm"
        className="justify-self-start"
        onClick={() => onAddCredential(env)}
      >
        <PlusIcon aria-hidden="true" />
        Adicionar credencial
        <span className="sr-only"> em {env.name}</span>
      </Button>
    </li>
  );
}
