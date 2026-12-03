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
import { changePassword } from '@/services/auth';
import { toFriendlyError } from '@/lib/errors';
import {
  changePasswordSchema,
  MIN_PASSWORD_LENGTH,
  type ChangePasswordInput,
} from '@/lib/validation';

interface ChangePasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
}

export function ChangePasswordDialog({
  open,
  onOpenChange,
  email,
}: ChangePasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Alterar senha</DialogTitle>
          <DialogDescription>
            As sessões abertas em outros aparelhos serão encerradas.
          </DialogDescription>
        </DialogHeader>
        <ChangePasswordForm email={email} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

const FIELDS = new Set(['currentPassword', 'newPassword', 'confirmPassword']);

function ChangePasswordForm({
  email,
  onDone,
}: {
  email: string;
  onDone: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(values: ChangePasswordInput) {
    setFormError(null);
    try {
      await changePassword(email, values.currentPassword, values.newPassword);
      toast.success('Senha alterada.');
      onDone();
    } catch (error) {
      const friendly = toFriendlyError(error);
      if (friendly.field && FIELDS.has(friendly.field)) {
        setError(
          friendly.field as keyof ChangePasswordInput,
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
        id="senha-atual"
        label="Senha atual"
        error={errors.currentPassword?.message}
        required
      >
        {(control) => (
          <Input
            {...control}
            type="password"
            autoComplete="current-password"
            {...register('currentPassword')}
          />
        )}
      </FormField>

      <FormField
        id="senha-nova"
        label="Nova senha"
        error={errors.newPassword?.message}
        hint={`Pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`}
        required
      >
        {(control) => (
          <Input
            {...control}
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
          />
        )}
      </FormField>

      <FormField
        id="senha-confirmacao"
        label="Repita a nova senha"
        error={errors.confirmPassword?.message}
        required
      >
        {(control) => (
          <Input
            {...control}
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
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
          {isSubmitting ? 'Salvando…' : 'Alterar senha'}
        </Button>
      </DialogFooter>
    </form>
  );
}
