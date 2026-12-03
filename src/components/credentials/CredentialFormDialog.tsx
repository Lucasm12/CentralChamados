import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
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
import { useSaveCredential } from '@/hooks/useSystems';
import { ENVIRONMENT_KIND_LABEL } from '@/lib/constants';
import { toFriendlyError } from '@/lib/errors';
import {
  credentialCreateSchema,
  credentialUpdateSchema,
  MAX_PASSWORD_LENGTH,
  type CredentialInput,
} from '@/lib/validation';
import type { Credential, Environment } from '@/types';

const FIELDS = new Set<string>(Object.keys(credentialUpdateSchema.shape));

interface CredentialFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  environment: Environment | null;
  /** Credencial a editar; null para cadastrar uma nova. */
  credential: Credential | null;
}

export function CredentialFormDialog({
  open,
  onOpenChange,
  environment,
  credential,
}: CredentialFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {credential ? 'Editar credencial' : 'Nova credencial'}
          </DialogTitle>
          <DialogDescription>
            {environment &&
              `${environment.name} · ${ENVIRONMENT_KIND_LABEL[environment.kind]}`}
          </DialogDescription>
        </DialogHeader>
        {environment && (
          <CredentialForm
            environmentId={environment.id}
            credential={credential}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface CredentialFormProps {
  environmentId: string;
  credential: Credential | null;
  onDone: () => void;
}

function CredentialForm({
  environmentId,
  credential,
  onDone,
}: CredentialFormProps) {
  const isEditing = credential !== null;
  const saveCredential = useSaveCredential();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CredentialInput>({
    resolver: zodResolver(
      isEditing ? credentialUpdateSchema : credentialCreateSchema
    ),
    defaultValues: {
      label: credential?.label ?? '',
      username: credential?.username ?? '',
      // A senha atual nunca é carregada no formulário.
      password: '',
      notes: credential?.notes ?? '',
    },
  });

  async function onSubmit(values: CredentialInput) {
    setFormError(null);
    try {
      await saveCredential.mutateAsync({
        id: credential?.id,
        environmentId,
        input: values,
      });
      toast.success(
        isEditing ? 'Credencial atualizada.' : 'Credencial cadastrada.'
      );
      onDone();
    } catch (error) {
      const friendly = toFriendlyError(error);
      if (friendly.field && FIELDS.has(friendly.field)) {
        setError(
          friendly.field as keyof CredentialInput,
          { message: friendly.message },
          { shouldFocus: true }
        );
      } else {
        setFormError(friendly.message);
      }
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      autoComplete="off"
      className="grid gap-4"
    >
      {formError && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-900"
        >
          {formError}
        </p>
      )}

      <FormField
        id="credencial-identificacao"
        label="Identificação"
        error={errors.label?.message}
        hint="Para que serve este acesso. Ex.: Administrador, Usuário cidadão, Banco de dados."
        required
      >
        {(control) => (
          <Input {...control} maxLength={80} {...register('label')} />
        )}
      </FormField>

      <FormField
        id="credencial-usuario"
        label="Usuário"
        error={errors.username?.message}
        hint="Login, e-mail ou CPF de teste usado para entrar."
        required
      >
        {(control) => (
          <Input
            {...control}
            maxLength={200}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            {...register('username')}
          />
        )}
      </FormField>

      <FormField
        id="credencial-senha"
        label={isEditing ? 'Nova senha' : 'Senha'}
        error={errors.password?.message}
        hint={
          isEditing
            ? 'Deixe em branco para manter a senha atual.'
            : 'Fica guardada criptografada no cofre do Supabase.'
        }
        required={!isEditing}
      >
        {(control) => (
          <div className="relative">
            <Input
              {...control}
              type={showPassword ? 'text' : 'password'}
              className="pr-12"
              maxLength={MAX_PASSWORD_LENGTH}
              // Evita que o navegador ofereça salvar ou preencher a senha do próprio app.
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              {...register('password')}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((current) => !current)}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </Button>
          </div>
        )}
      </FormField>

      <FormField
        id="credencial-observacoes"
        label="Observações"
        error={errors.notes?.message}
        hint="Ex.: perfil com acesso ao módulo financeiro. Não repita a senha aqui."
      >
        {(control) => (
          <Textarea
            {...control}
            rows={2}
            maxLength={500}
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
          {isSubmitting ? 'Salvando…' : 'Salvar credencial'}
        </Button>
      </DialogFooter>
    </form>
  );
}
