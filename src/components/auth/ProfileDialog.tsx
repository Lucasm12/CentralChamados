import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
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
import { useAuth } from '@/hooks/useAuth';
import { toFriendlyError } from '@/lib/errors';
import { profileSchema, type ProfileInput } from '@/lib/validation';
import { updateProfileName } from '@/services/auth';

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileDialog({ open, onOpenChange }: ProfileDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Meu nome</DialogTitle>
          <DialogDescription>
            É o nome que aparece como responsável nos chamados.
          </DialogDescription>
        </DialogHeader>
        <ProfileForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ProfileForm({ onDone }: { onDone: () => void }) {
  const { profile, reloadProfile } = useAuth();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: profile?.name ?? '' },
  });

  async function onSubmit(values: ProfileInput) {
    if (!profile) return;
    setFormError(null);
    try {
      await updateProfileName(profile.id, values.name);
      await reloadProfile();
      await queryClient.invalidateQueries();
      toast.success('Nome atualizado.');
      onDone();
    } catch (error) {
      setFormError(toFriendlyError(error).message);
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
        id="perfil-nome"
        label="Nome"
        error={errors.name?.message}
        required
      >
        {(control) => (
          <Input
            {...control}
            autoComplete="name"
            maxLength={120}
            {...register('name')}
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
          {isSubmitting ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  );
}
