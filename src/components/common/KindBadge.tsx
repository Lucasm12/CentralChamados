import { Badge } from '@/components/ui/badge';
import { ENVIRONMENT_KINDS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { EnvironmentKind } from '@/types';

/** Selo colorido de Homologação / Produção. */
export function KindBadge({ kind }: { kind: EnvironmentKind }) {
  const config = ENVIRONMENT_KINDS.find((k) => k.value === kind);
  return (
    <Badge className={cn('font-semibold', config?.badgeClassName)}>
      {config?.label ?? kind}
    </Badge>
  );
}
