import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCredential,
  deleteCredential,
  updateCredential,
} from '@/services/credentials';
import {
  createEnvironment,
  createSystem,
  deleteEnvironment,
  deleteSystem,
  listSystems,
  updateEnvironment,
  updateSystem,
} from '@/services/systems';
import type {
  CredentialInput,
  EnvironmentInput,
  SystemInput,
} from '@/lib/validation';
import { TICKETS_KEY } from './useTickets';

const SYSTEMS_KEY = ['systems'] as const;

export function useSystems() {
  return useQuery({ queryKey: SYSTEMS_KEY, queryFn: listSystems });
}

function useInvalidateSystems() {
  const queryClient = useQueryClient();
  // Os chamados mostram ambientes e credenciais, então também são recarregados.
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: SYSTEMS_KEY }),
      queryClient.invalidateQueries({ queryKey: TICKETS_KEY }),
    ]);
}

export function useSaveSystem() {
  const invalidate = useInvalidateSystems();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: SystemInput }) =>
      id ? updateSystem(id, input) : createSystem(input),
    onSuccess: invalidate,
  });
}

export function useDeleteSystem() {
  const invalidate = useInvalidateSystems();
  return useMutation({ mutationFn: deleteSystem, onSuccess: invalidate });
}

export function useSaveEnvironment() {
  const invalidate = useInvalidateSystems();
  return useMutation({
    mutationFn: ({
      id,
      systemId,
      input,
    }: {
      id?: string;
      systemId: string;
      input: EnvironmentInput;
    }) =>
      id ? updateEnvironment(id, input) : createEnvironment(systemId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteEnvironment() {
  const invalidate = useInvalidateSystems();
  return useMutation({ mutationFn: deleteEnvironment, onSuccess: invalidate });
}

export function useSaveCredential() {
  const invalidate = useInvalidateSystems();
  return useMutation({
    mutationFn: ({
      id,
      environmentId,
      input,
    }: {
      id?: string;
      environmentId: string;
      input: CredentialInput;
    }) =>
      id ? updateCredential(id, input) : createCredential(environmentId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteCredential() {
  const invalidate = useInvalidateSystems();
  return useMutation({ mutationFn: deleteCredential, onSuccess: invalidate });
}
