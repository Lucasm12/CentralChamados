/** Mostrada quando o build foi feito sem as variáveis do Supabase. */
export function ConfigMissingPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="bg-card max-w-lg rounded-2xl border p-6">
        <h1 className="text-xl font-semibold">Configuração incompleta</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Defina <code>VITE_SUPABASE_URL</code> e{' '}
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> no arquivo{' '}
          <code>.env</code> (desenvolvimento) ou nas variáveis de ambiente do
          projeto na Vercel e gere o build de novo. O passo a passo está no
          README.
        </p>
      </div>
    </main>
  );
}
