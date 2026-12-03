import type { Environment, LinkedEnvironment } from '@/types';

const KIND_ORDER = { homologacao: 0, producao: 1 } as const;

/** Homologação antes de produção; dentro do mesmo tipo, por nome. */
export function compareEnvironments(a: Environment, b: Environment): number {
  return (
    KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
    a.name.localeCompare(b.name, 'pt-BR')
  );
}

/** Agrupa por sistema (ordem alfabética) e, dentro dele, homologação antes de produção. */
export function compareLinkedEnvironments(
  a: LinkedEnvironment,
  b: LinkedEnvironment
): number {
  const bySystem = (a.system?.name ?? '').localeCompare(
    b.system?.name ?? '',
    'pt-BR'
  );
  return bySystem || compareEnvironments(a, b);
}

/** Credenciais do ambiente em ordem alfabética de identificação. */
export function withSortedCredentials<T extends Environment>(env: T): T {
  return {
    ...env,
    credentials: [...env.credentials].sort((a, b) =>
      a.label.localeCompare(b.label, 'pt-BR')
    ),
  };
}
