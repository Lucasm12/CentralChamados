import { CopyIcon, ExternalLinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { isHttpUrl, shortUrl } from '@/lib/url';
import { cn } from '@/lib/utils';

interface LinkWithCopyProps {
  /** Nome do link, ex.: "Homologação". Vai no texto de acessibilidade. */
  label: string;
  url: string;
  /** Texto quando o link ainda não foi informado. */
  emptyText?: string;
  className?: string;
}

/** Link externo (abre em nova aba) com botão para copiar. */
export function LinkWithCopy({
  label,
  url,
  emptyText = 'Não informado',
  className,
}: LinkWithCopyProps) {
  const copy = useCopyToClipboard();

  if (!url) {
    return (
      <span className={cn('text-muted-foreground text-sm italic', className)}>
        {emptyText}
      </span>
    );
  }

  // Defesa extra: o banco já recusa links que não são http(s).
  if (!isHttpUrl(url)) {
    return <span className={cn('text-sm break-all', className)}>{url}</span>;
  }

  return (
    <div className={cn('flex min-w-0 items-center gap-1', className)}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary inline-flex min-h-11 min-w-0 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline md:min-h-8"
        title={url}
      >
        <ExternalLinkIcon className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{shortUrl(url)}</span>
        <span className="sr-only">(abre em nova aba)</span>
      </a>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="shrink-0"
        aria-label={`Copiar link de ${label}`}
        title="Copiar link"
        onClick={() => copy(url)}
      >
        <CopyIcon />
      </Button>
    </div>
  );
}
