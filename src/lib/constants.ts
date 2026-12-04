import type { EnvironmentKind } from '@/types';

export const PAGE_SIZE = 20;

// Cores e ícones de cada tipo ficam em components/common/kind-style.ts.
export const ENVIRONMENT_KINDS: { value: EnvironmentKind; label: string }[] = [
  { value: 'homologacao', label: 'Homologação' },
  { value: 'producao', label: 'Produção' },
];

export const ENVIRONMENT_KIND_LABEL = Object.fromEntries(
  ENVIRONMENT_KINDS.map((k) => [k.value, k.label])
) as Record<EnvironmentKind, string>;

/** Quanto tempo a senha revelada fica visível antes de ser escondida de novo. */
export const REVEAL_TIMEOUT_MS = 30_000;
