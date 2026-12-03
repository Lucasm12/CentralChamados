import { useState } from 'react';
import { PlusIcon, SearchIcon, ServerIcon } from 'lucide-react';
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { CredentialFormDialog } from '@/components/credentials/CredentialFormDialog';
import { EnvironmentFormDialog } from '@/components/systems/EnvironmentFormDialog';
import { SystemCard } from '@/components/systems/SystemCard';
import { SystemFormDialog } from '@/components/systems/SystemFormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import {
  useDeleteCredential,
  useDeleteEnvironment,
  useDeleteSystem,
  useSystems,
} from '@/hooks/useSystems';
import type { Credential, Environment, EnvironmentKind, System } from '@/types';

/** Busca no sistema, nos ambientes e na identificação e usuário das credenciais. */
function matchesSearch(system: System, term: string): boolean {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    system.name,
    system.description,
    ...system.environments.flatMap((env) => [
      env.name,
      env.url,
      ...env.credentials.flatMap((cred) => [cred.label, cred.username]),
    ]),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}

export default function SystemsPage() {
  const { session, isAdmin } = useAuth();
  const userId = session?.user.id ?? '';
  const systems = useSystems();
  const deleteSystem = useDeleteSystem();
  const deleteEnvironment = useDeleteEnvironment();
  const deleteCredential = useDeleteCredential();

  const [search, setSearch] = useState('');
  const [systemForm, setSystemForm] = useState<{
    open: boolean;
    system: System | null;
  }>({ open: false, system: null });
  const [environmentForm, setEnvironmentForm] = useState<{
    open: boolean;
    system: System | null;
    environment: Environment | null;
    kind: EnvironmentKind;
  }>({ open: false, system: null, environment: null, kind: 'homologacao' });
  const [credentialForm, setCredentialForm] = useState<{
    open: boolean;
    environment: Environment | null;
    credential: Credential | null;
  }>({ open: false, environment: null, credential: null });
  const [deletingSystem, setDeletingSystem] = useState<System | null>(null);
  const [deletingEnvironment, setDeletingEnvironment] =
    useState<Environment | null>(null);
  const [deletingCredential, setDeletingCredential] =
    useState<Credential | null>(null);

  const canDelete = (createdBy: string) => isAdmin || createdBy === userId;
  const visibleSystems = (systems.data ?? []).filter((system) =>
    matchesSearch(system, search)
  );

  function openNewSystem() {
    setSystemForm({ open: true, system: null });
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Ambientes e senhas</h1>
          <p className="text-muted-foreground text-sm">
            Links e credenciais de homologação e produção de cada sistema.
          </p>
        </div>
        <Button onClick={openNewSystem}>
          <PlusIcon aria-hidden="true" />
          Novo sistema
        </Button>
      </div>

      <div className="grid max-w-md gap-1.5">
        <Label htmlFor="busca-sistemas">Buscar</Label>
        <div className="relative">
          <SearchIcon
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            id="busca-sistemas"
            type="search"
            className="pl-8"
            placeholder="Sistema, ambiente, link ou usuário"
            value={search}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      <section aria-label="Lista de sistemas" className="grid gap-4">
        {systems.isPending ? (
          Array.from({ length: 2 }, (_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))
        ) : systems.isError ? (
          <ErrorState error={systems.error} onRetry={() => systems.refetch()} />
        ) : systems.data.length === 0 ? (
          <EmptyState
            icon={<ServerIcon className="size-6" />}
            title="Nenhum sistema cadastrado ainda"
            description="Cadastre o sistema, os ambientes de homologação e produção e as credenciais de acesso de cada um."
            action={
              <Button onClick={openNewSystem}>
                <PlusIcon aria-hidden="true" />
                Cadastrar sistema
              </Button>
            }
          />
        ) : visibleSystems.length === 0 ? (
          <EmptyState
            icon={<SearchIcon className="size-6" />}
            title="Nenhum sistema encontrado com essa busca"
            action={
              <Button variant="outline" onClick={() => setSearch('')}>
                Limpar busca
              </Button>
            }
          />
        ) : (
          visibleSystems.map((system) => (
            <SystemCard
              key={system.id}
              system={system}
              canDelete={canDelete}
              onEdit={(selected) =>
                setSystemForm({ open: true, system: selected })
              }
              onDelete={setDeletingSystem}
              onAddEnvironment={(selected, kind) =>
                setEnvironmentForm({
                  open: true,
                  system: selected,
                  environment: null,
                  kind,
                })
              }
              onEditEnvironment={(selected, environment) =>
                setEnvironmentForm({
                  open: true,
                  system: selected,
                  environment,
                  kind: environment.kind,
                })
              }
              onDeleteEnvironment={setDeletingEnvironment}
              onAddCredential={(environment) =>
                setCredentialForm({ open: true, environment, credential: null })
              }
              onEditCredential={(environment, credential) =>
                setCredentialForm({ open: true, environment, credential })
              }
              onDeleteCredential={setDeletingCredential}
            />
          ))
        )}
      </section>

      <SystemFormDialog
        open={systemForm.open}
        onOpenChange={(open) =>
          setSystemForm((current) => ({ ...current, open }))
        }
        system={systemForm.system}
      />

      <EnvironmentFormDialog
        open={environmentForm.open}
        onOpenChange={(open) =>
          setEnvironmentForm((current) => ({ ...current, open }))
        }
        system={environmentForm.system}
        environment={environmentForm.environment}
        defaultKind={environmentForm.kind}
      />

      <CredentialFormDialog
        open={credentialForm.open}
        onOpenChange={(open) =>
          setCredentialForm((current) => ({ ...current, open }))
        }
        environment={credentialForm.environment}
        credential={credentialForm.credential}
      />

      <ConfirmDeleteDialog
        open={deletingSystem !== null}
        onOpenChange={(open) => !open && setDeletingSystem(null)}
        title={`Excluir o sistema ${deletingSystem?.name ?? ''}?`}
        description="Os ambientes e as senhas dele também serão excluídos. Sistemas com ambientes vinculados a chamados não podem ser excluídos."
        successMessage="Sistema excluído."
        onConfirm={() => deleteSystem.mutateAsync(deletingSystem!.id)}
      />

      <ConfirmDeleteDialog
        open={deletingEnvironment !== null}
        onOpenChange={(open) => !open && setDeletingEnvironment(null)}
        title={`Excluir o ambiente ${deletingEnvironment?.name ?? ''}?`}
        description="O link e as senhas deste ambiente serão excluídos. Ambientes vinculados a chamados não podem ser excluídos."
        successMessage="Ambiente excluído."
        onConfirm={() => deleteEnvironment.mutateAsync(deletingEnvironment!.id)}
      />

      <ConfirmDeleteDialog
        open={deletingCredential !== null}
        onOpenChange={(open) => !open && setDeletingCredential(null)}
        title={`Excluir a credencial ${deletingCredential?.label ?? ''}?`}
        description="O usuário e a senha serão apagados do cofre. Esta ação não pode ser desfeita."
        successMessage="Credencial excluída."
        onConfirm={() => deleteCredential.mutateAsync(deletingCredential!.id)}
      />
    </div>
  );
}
