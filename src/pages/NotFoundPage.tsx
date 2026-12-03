import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-muted-foreground text-sm">
        O endereço pode ter mudado ou não existe.
      </p>
      <Button asChild>
        <Link to="/">Ir para os chamados</Link>
      </Button>
    </main>
  );
}
