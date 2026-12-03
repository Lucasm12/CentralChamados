import { useState } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  type Location,
} from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LayersIcon } from 'lucide-react';
import { FormField } from '@/components/common/FormField';
import { FullPageSpinner } from '@/components/layout/FullPageSpinner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { loginErrorMessage } from '@/lib/errors';
import { loginSchema, type LoginInput } from '@/lib/validation';
import { signIn } from '@/services/auth';

export default function LoginPage() {
  const { session, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);

  const from = (location.state as { from?: Location } | null)?.from;
  const redirectTo = from ? `${from.pathname}${from.search}` : '/';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    try {
      await signIn(values.email, values.password);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setFormError(loginErrorMessage(error));
    }
  }

  if (isLoading) return <FullPageSpinner />;
  if (session) return <Navigate to={redirectTo} replace />;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="bg-card w-full max-w-sm rounded-2xl border p-6 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span
            className="bg-primary text-primary-foreground rounded-xl p-2.5"
            aria-hidden="true"
          >
            <LayersIcon className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold">Central de Ambientes</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Links e senhas dos ambientes de homologação e produção, num lugar
              só.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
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
            id="login-email"
            label="E-mail"
            error={errors.email?.message}
            required
          >
            {(control) => (
              <Input
                {...control}
                type="email"
                autoComplete="username"
                inputMode="email"
                {...register('email')}
              />
            )}
          </FormField>

          <FormField
            id="login-senha"
            label="Senha"
            error={errors.password?.message}
            required
          >
            {(control) => (
              <Input
                {...control}
                type="password"
                autoComplete="current-password"
                {...register('password')}
              />
            )}
          </FormField>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>

        <p className="text-muted-foreground mt-6 text-center text-xs">
          Sem acesso ou esqueceu a senha? Fale com o administrador do sistema.
        </p>
      </div>
    </main>
  );
}
