import { Loader2Icon } from 'lucide-react';

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status">
      <Loader2Icon
        className="text-primary size-8 animate-spin"
        aria-hidden="true"
      />
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
