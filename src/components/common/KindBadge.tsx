import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { EnvironmentKind } from '@/types';
import { KIND_STYLE } from './kind-style';

/** Selo colorido de Homologação / Produção, com ícone. */
export function KindBadge({ kind }: { kind: EnvironmentKind }) {
  const style = KIND_STYLE[kind];
  const Icon = style.icon;
  return (
    <Badge className={cn('font-semibold', style.badge)}>
      <Icon aria-hidden="true" />
      {style.label}
    </Badge>
  );
}
