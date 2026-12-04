import { FlaskConicalIcon, GlobeIcon, type LucideIcon } from 'lucide-react';
import { ENVIRONMENT_KIND_LABEL } from '@/lib/constants';
import type { EnvironmentKind } from '@/types';

interface KindStyle {
  label: string;
  icon: LucideIcon;
  /** Selo com o nome do tipo. */
  badge: string;
  /** Bloco do ambiente: faixa colorida à esquerda e fundo claro. */
  surface: string;
  /** Quadradinho do ícone no título das colunas. */
  chip: string;
}

/** Cores e ícones de cada tipo de ambiente: âmbar para homologação, azul para produção. */
export const KIND_STYLE: Record<EnvironmentKind, KindStyle> = {
  homologacao: {
    label: ENVIRONMENT_KIND_LABEL.homologacao,
    icon: FlaskConicalIcon,
    badge: 'bg-amber-100 text-amber-900',
    surface: 'border-l-amber-400 bg-amber-50/70',
    chip: 'bg-amber-100 text-amber-800',
  },
  producao: {
    label: ENVIRONMENT_KIND_LABEL.producao,
    icon: GlobeIcon,
    badge: 'bg-blue-100 text-blue-900',
    surface: 'border-l-blue-500 bg-blue-50/70',
    chip: 'bg-blue-100 text-blue-800',
  },
};
