import { useState } from 'react';
import { useForm } from 'react-hook-form';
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
import { Textarea } from '@/components/ui/textarea';
import { useSaveSystem } from '@/hooks/useSystems';
import { toFriendlyError } from '@/lib/errors';
import { systemSchema, type SystemInput } from '@/lib/validation';
import type { System } from '@/types';

const FIELDS = new Set<string>(Object.keys(systemSchema.shape));

interface SystemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sistema a editar; null para cadastrar um novo. */
  system: System | null;
}

export function SystemFormDialog({
  open,
  onOpenChange,
  system,
}: SystemFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {system ? `Editar ${system.name}` : 'Novo sistema'}
          </DialogTitle>
          <DialogDescription>
            Depois de salvar, adicione os ambientes de homologação e produção e
            as credenciais de cada um.
          </DialogDescription>
        </DialogHeader>
        <SystemForm system={system} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SystemForm({
  system,
  onDone,
}: {
  system: System | null;
  onDone: () => void;
}) {
  const saveSystem = useSaveSystem();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SystemInput>({
    resolver: zodResolver(systemSchema),
    defaultValues: {
      name: system?.name ?? '',
      description: system?.description ?? '',
      repository_url: system?.repository_url ?? '',
    },
  });

  async function onSubmit(values: SystemInput) {
    setFormError(null);
    try {
      await saveSystem.mutateAsync({ id: system?.id, input: values });
      toast.success(system ? 'Sistema atualizado.' : 'Sistema cadastrado.');
      onDone();
    } catch (error) {
      const friendly = toFriendlyError(error);
      if (friendly.field && FIELDS.has(friendly.field)) {
        setError(
          friendly.field as keyof SystemInput,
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

      <FormField
        id="sistema-nome"
        label="Nome"
        error={errors.name?.message}
        required
      >
        {(control) => (
          <Input
            {...control}
            maxLength={80}
            placeholder="Ex.: Codifica"
            {...register('name')}
          />
        )}
      </FormField>

      <FormField
        id="sistema-descricao"
        label="Descrição"
        error={errors.description?.message}
      >
        {(control) => (
          <Textarea
            {...control}
            rows={2}
            maxLength={300}
            placeholder="Para que serve o sistema"
            {...register('description')}
          />
        )}
      </FormField>

      <FormField
        id="sistema-repositorio"
        label="Link do repositório"
        error={errors.repository_url?.message}
      >
        {(control) => (
          <Input
            {...control}
            type="url"
            inputMode="url"
            maxLength={500}
            placeholder="https://gitlab..."
            {...register('repository_url')}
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
          {isSubmitting ? 'Salvando…' : 'Salvar sistema'}
        </Button>
      </DialogFooter>
    </form>
  );
}
