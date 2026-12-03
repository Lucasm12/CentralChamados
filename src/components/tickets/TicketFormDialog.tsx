import { useState } from 'react';
import { Link } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { toFriendlyError } from '@/lib/errors';
import { ticketSchema, type TicketInput } from '@/lib/validation';
import { useSaveTicket } from '@/hooks/useTickets';
import type { System, Ticket } from '@/types';
import { EnvironmentPicker } from './EnvironmentPicker';

const FIELDS = new Set<string>(Object.keys(ticketSchema.shape));

interface TicketFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chamado a editar; null para cadastrar um novo. */
  ticket: Ticket | null;
  systems: System[];
  isLoadingSystems: boolean;
}

export function TicketFormDialog({
  open,
  onOpenChange,
  ticket,
  ...formProps
}: TicketFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {ticket ? `Editar chamado ${ticket.code}` : 'Novo chamado'}
          </DialogTitle>
          <DialogDescription>
            Vincule o chamado aos ambientes onde ele deve ser testado.
          </DialogDescription>
        </DialogHeader>
        {/* O formulário só existe com o diálogo aberto: abre sempre com os dados atuais. */}
        <TicketForm
          ticket={ticket}
          onDone={() => onOpenChange(false)}
          {...formProps}
        />
      </DialogContent>
    </Dialog>
  );
}

interface TicketFormProps extends Omit<
  TicketFormDialogProps,
  'open' | 'onOpenChange'
> {
  onDone: () => void;
}

function TicketForm({
  ticket,
  systems,
  isLoadingSystems,
  onDone,
}: TicketFormProps) {
  const saveTicket = useSaveTicket();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TicketInput>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      code: ticket?.code ?? '',
      title: ticket?.title ?? '',
      environment_ids: ticket?.environments.map((env) => env.id) ?? [],
    },
  });

  const hasEnvironments = systems.some(
    (system) => system.environments.length > 0
  );

  async function onSubmit(values: TicketInput) {
    setFormError(null);
    try {
      await saveTicket.mutateAsync({ id: ticket?.id, input: values });
      toast.success(ticket ? 'Chamado atualizado.' : 'Chamado cadastrado.');
      onDone();
    } catch (error) {
      const friendly = toFriendlyError(error);
      if (friendly.field && FIELDS.has(friendly.field)) {
        setError(
          friendly.field as keyof TicketInput,
          { message: friendly.message },
          { shouldFocus: true }
        );
      } else {
        setFormError(friendly.message);
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      {formError && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-900"
        >
          {formError}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <FormField
          id="chamado-numero"
          label="Número do chamado"
          error={errors.code?.message}
          required
        >
          {(control) => (
            <Input
              {...control}
              maxLength={40}
              placeholder="Ex.: 1234"
              {...register('code')}
            />
          )}
        </FormField>

        <FormField
          id="chamado-titulo"
          label="Título"
          error={errors.title?.message}
          required
        >
          {(control) => (
            <Input
              {...control}
              maxLength={200}
              placeholder="Ex.: Ajustar filtro de data no relatório"
              {...register('title')}
            />
          )}
        </FormField>
      </div>

      {isLoadingSystems ? (
        <p className="text-muted-foreground text-sm">Carregando ambientes…</p>
      ) : hasEnvironments ? (
        <Controller
          control={control}
          name="environment_ids"
          render={({ field }) => (
            <EnvironmentPicker
              id="chamado-ambientes"
              systems={systems}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={errors.environment_ids?.message}
            />
          )}
        />
      ) : (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
        >
          Nenhum ambiente cadastrado ainda.{' '}
          <Link to="/ambientes" className="font-medium underline">
            Cadastre os ambientes
          </Link>{' '}
          de homologação e produção primeiro.
        </p>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={isSubmitting || !hasEnvironments}>
          {isSubmitting ? 'Salvando…' : 'Salvar chamado'}
        </Button>
      </DialogFooter>
    </form>
  );
}
