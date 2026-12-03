import type { EnvironmentKind } from '@/types';

export const PAGE_SIZE = 20;

export const ENVIRONMENT_KINDS: {
  value: EnvironmentKind;
  label: string;
  badgeClassName: string;
}[] = [
  {
    value: 'homologacao',
    label: 'Homologação',
    badgeClassName: 'bg-amber-100 text-amber-900',
  },
  {
    value: 'producao',
    label: 'Produção',
    badgeClassName: 'bg-blue-100 text-blue-900',
  },
];

export const ENVIRONMENT_KIND_LABEL = Object.fromEntries(
  ENVIRONMENT_KINDS.map((k) => [k.value, k.label])
) as Record<EnvironmentKind, string>;

/** Quanto tempo a senha revelada fica visível antes de ser escondida de novo. */
export const REVEAL_TIMEOUT_MS = 30_000;
