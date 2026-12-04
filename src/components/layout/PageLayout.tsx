import type { ComponentProps, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Botão principal da página: branco com texto azul, para destacar na faixa azul. */
export function PageActionButton({
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn(
        'text-primary h-11 bg-white px-4 shadow-sm hover:bg-white/90 focus-visible:ring-white/60 md:h-10',
        className
      )}
      {...props}
    />
  );
}

interface PageLayoutProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Botão principal da página, no canto da faixa azul. */
  action?: ReactNode;
  /** Busca e filtros, abaixo do título. */
  toolbar?: ReactNode;
  children: ReactNode;
}

/**
 * Página com cabeçalho na faixa azul (continuação do topo) e o conteúdo
 * subindo um pouco sobre ela.
 */
export function PageLayout({
  icon: Icon,
  title,
  description,
  action,
  toolbar,
  children,
}: PageLayoutProps) {
  return (
    <>
      <div className="app-band relative overflow-hidden text-white">
        <div
          className="app-band-glow pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-6xl gap-6 px-4 pt-6 pb-20 sm:pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <span
                className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 sm:grid"
                aria-hidden="true"
              >
                <Icon className="size-6" />
              </span>
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  {title}
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-white/90 sm:text-base">
                  {description}
                </p>
              </div>
            </div>
            {action}
          </div>
          {toolbar}
        </div>
      </div>

      <div className="relative mx-auto -mt-14 grid w-full max-w-6xl gap-4 px-4 pb-12">
        {children}
      </div>
    </>
  );
}
