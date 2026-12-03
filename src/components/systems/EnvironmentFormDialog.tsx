import { useState } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useSaveEnvironment } from '@/hooks/useSystems';
import { ENVIRONMENT_KINDS } from '@/lib/constants';
import { toFriendlyError } from '@/lib/errors';
import { environmentSchema, type EnvironmentInput } from '@/lib/validation';
import type { Environment, EnvironmentKind, System } from '@/types';

const FIELDS = new Set<string>(Object.keys(environmentSchema.shape));

interface EnvironmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  system: System | null;
  /** Ambiente a editar; null para cadastrar um novo. */
  environment: Environment | null;
  /** Tipo já escolhido ao cadastrar a partir de uma seção (ex.: Homologação). */
  defaultKind?: EnvironmentKind;
}

export function EnvironmentFormDialog({
  open,
  onOpenChange,
  system,
  environment,
  defaultKind = 'homologacao',
}: EnvironmentFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {environment ? 'Editar ambiente' : 'Novo ambiente'}
          </DialogTitle>
          <DialogDescription>{system?.name}</DialogDescription>
        </DialogHeader>
        {system && (
          <EnvironmentForm
            systemId={system.id}
            environment={environment}
            defaultKind={defaultKind}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface EnvironmentFormProps {
  systemId: string;
  environment: Environment | null;
  defaultKind: EnvironmentKind;
  onDone: () => void;
}

function EnvironmentForm({
  systemId,
  environment,
  defaultKind,
  onDone,
}: EnvironmentFormProps) {
  const saveEnvironment = useSaveEnvironment();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EnvironmentInput>({
    resolver: zodResolver(environmentSchema),
    defaultValues: {
      kind: environment?.kind ?? defaultKind,
      name: environment?.name ?? '',
      url: environment?.url ?? '',
      notes: environment?.notes ?? '',
    },
  });

  async function onSubmit(values: EnvironmentInput) {
    setFormError(null);
    try {
      await saveEnvironment.mutateAsync({
        id: environment?.id,
        systemId,
        input: values,
      });
      toast.success(
        environment ? 'Ambiente atualizado.' : 'Ambiente cadastrado.'
      );
      onDone();
    } catch (error) {
      const friendly = toFriendlyError(error);
      if (friendly.field && FIELDS.has(friendly.field)) {
        setError(
          friendly.field as keyof EnvironmentInput,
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

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="ambiente-tipo"
          label="Tipo"
          error={errors.kind?.message}
          required
        >
          {(controlProps) => (
            <Controller
              control={control}
              name="kind"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    {...controlProps}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ENVIRONMENT_KINDS.map((kind) => (
                      <SelectItem key={kind.value} value={kind.value}>
                        {kind.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
        </FormField>

        <FormField
          id="ambiente-nome"
          label="Nome"
          error={errors.name?.message}
          required
        >
          {(control) => (
            <Input
              {...control}
              maxLength={80}
              placeholder="Ex.: Portal, Painel admin, API"
              {...register('name')}
            />
          )}
        </FormField>
      </div>

      <FormField
        id="ambiente-link"
        label="Link"
        error={errors.url?.message}
        required
      >
        {(control) => (
          <Input
            {...control}
            type="url"
            inputMode="url"
            maxLength={500}
            placeholder="https://"
            {...register('url')}
          />
        )}
      </FormField>

      <FormField
        id="ambiente-observacoes"
        label="Observações"
        error={errors.notes?.message}
        hint="Ex.: precisa de VPN. Não coloque senhas aqui: elas vão em Credenciais, abaixo do ambiente."
      >
        {(control) => (
          <Textarea
            {...control}
            rows={3}
            maxLength={1000}
            {...register('notes')}
          />
        )}
      </FormField>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : 'Salvar ambiente'}
        </Button>
      </DialogFooter>
    </form>
  );
}
