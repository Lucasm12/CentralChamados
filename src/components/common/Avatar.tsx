import { getInitials } from '@/lib/initials';
import { cn } from '@/lib/utils';

interface AvatarProps {
  name: string | null | undefined;
  className?: string;
}

/** Círculo com as iniciais da pessoa. Decorativo: o nome aparece ao lado. */
export function Avatar({ name, className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-full text-[0.7rem] font-semibold',
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}
