import { useState, type Ref } from 'react';
import { SearchIcon } from 'lucide-react';
import { KindBadge } from '@/components/common/KindBadge';
import { Input } from '@/components/ui/input';
import { shortUrl } from '@/lib/url';
import { MAX_TICKET_ENVIRONMENTS } from '@/lib/validation';
import { cn } from '@/lib/utils';
import type { System } from '@/types';

/** A partir de quantos ambientes aparece o campo para filtrar a lista. */
const FILTER_THRESHOLD = 8;

interface EnvironmentPickerProps {
  id: string;
  systems: System[];
  value: string[];
  onChange: (value: string[]) => void;
  onBlur: () => void;
  /** Recebe o foco quando o campo tem erro. */
  inputRef: Ref<HTMLInputElement>;
  error?: string;
}

/** Caixas de seleção dos ambientes, agrupadas por sistema. */
export function EnvironmentPicker({
  id,
  systems,
  value,
  onChange,
  onBlur,
  inputRef,
  error,
}: EnvironmentPickerProps) {
  const [filter, setFilter] = useState('');
  const selected = new Set(value);
  const total = systems.reduce((sum, s) => sum + s.environments.length, 0);
  const needle = filter.trim().toLowerCase();

  const groups = systems
    .map((system) => ({
      system,
      environments: system.environments.filter(
        (env) =>
          !needle ||
          // Ambiente já marcado continua visível para poder desmarcar.
          selected.has(env.id) ||
          `${system.name} ${env.name} ${env.url}`.toLowerCase().includes(needle)
      ),
    }))
    .filter((group) => group.environments.length > 0);

  const firstEnvironmentId = groups[0]?.environments[0]?.id;

  function toggle(environmentId: string, checked: boolean) {
    onChange(
      checked
        ? [...value, environmentId]
        : value.filter((current) => current !== environmentId)
    );
  }

  const hintId = `${id}-dica`;
  const errorId = `${id}-erro`;

  return (
    <fieldset
      className="grid min-w-0 gap-2"
      aria-describedby={error ? `${hintId} ${errorId}` : hintId}
    >
      <legend className="mb-1.5 text-sm leading-none font-medium select-none">
        Ambientes
        <span className="text-destructive ml-1" aria-hidden="true">
          *
        </span>
      </legend>

      {total >= FILTER_THRESHOLD && (
        <div className="relative">
          <SearchIcon
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            type="search"
            className="pl-8"
            placeholder="Filtrar por sistema, ambiente ou link"
            aria-label="Filtrar ambientes"
            value={filter}
            maxLength={100}
            onChange={(event) => setFilter(event.target.value)}
            // Enter aqui filtra; não deve enviar o formulário.
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault();
            }}
          />
        </div>
      )}

      <div
        className={cn(
          'grid max-h-72 grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto rounded-lg border p-2',
          error && 'border-destructive'
        )}
      >
        {groups.length === 0 ? (
          <p className="text-muted-foreground p-1 text-sm">
            Nenhum ambiente encontrado com esse filtro.
          </p>
        ) : (
          groups.map(({ system, environments }) => (
            <div
              key={system.id}
              role="group"
              aria-labelledby={`${id}-sistema-${system.id}`}
              className="grid min-w-0 gap-0.5"
            >
              <p
                id={`${id}-sistema-${system.id}`}
                className="text-muted-foreground px-2 pt-1 text-xs font-semibold tracking-wide uppercase"
              >
                {system.name}
              </p>
              {environments.map((env) => (
                <label
                  key={env.id}
                  className="hover:bg-muted/60 flex min-h-11 min-w-0 cursor-pointer items-center gap-3 rounded-md px-2 py-1"
                >
                  <input
                    ref={env.id === firstEnvironmentId ? inputRef : undefined}
                    type="checkbox"
                    className="accent-primary size-4 shrink-0"
                    checked={selected.has(env.id)}
                    onChange={(event) => toggle(env.id, event.target.checked)}
                    onBlur={onBlur}
                    aria-invalid={Boolean(error)}
                  />
                  <KindBadge kind={env.kind} />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-medium">
                      {env.name}
                    </span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {shortUrl(env.url)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          ))
        )}
      </div>

      <p id={hintId} className="text-muted-foreground text-xs">
        {value.length === 0
          ? 'Marque onde o chamado deve ser testado.'
          : `${value.length} ${value.length === 1 ? 'ambiente escolhido' : 'ambientes escolhidos'} (máximo ${MAX_TICKET_ENVIRONMENTS}).`}
      </p>
      {error && (
        <p id={errorId} className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
