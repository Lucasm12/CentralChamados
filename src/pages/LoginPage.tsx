import { useState } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  type Location,
} from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRightIcon,
  CircleAlertIcon,
  EyeIcon,
  EyeOffIcon,
  LoaderCircleIcon,
  LockIcon,
  MailIcon,
  ShieldCheckIcon,
} from 'lucide-react';
import { LoginShowcase } from '@/components/auth/LoginShowcase';
import { FormField } from '@/components/common/FormField';
import { FullPageSpinner } from '@/components/layout/FullPageSpinner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { loginErrorMessage } from '@/lib/errors';
import { loginSchema, type LoginInput } from '@/lib/validation';
import { signIn } from '@/services/auth';

const FIELD_ICON =
  'text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2';

export default function LoginPage() {
  const { session, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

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
    <main className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <LoginShowcase />

      <section className="flex flex-1 items-start justify-center px-6 py-10 sm:px-10 sm:py-14 lg:items-center lg:py-12">
        <div className="animate-in fade-in w-full max-w-sm duration-500">
          <h1 className="text-2xl font-semibold tracking-tight">Entrar</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Use o e-mail e a senha da sua conta.
          </p>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="mt-8 grid gap-5"
          >
            {formError && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
              >
                <CircleAlertIcon
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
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
                <div className="relative">
                  <MailIcon className={FIELD_ICON} aria-hidden="true" />
                  <Input
                    {...control}
                    type="email"
                    autoComplete="username"
                    inputMode="email"
                    placeholder="nome@exemplo.gov.br"
                    className="pl-10 md:h-11"
                    {...register('email')}
                  />
                </div>
              )}
            </FormField>

            <FormField
              id="login-senha"
              label="Senha"
              error={errors.password?.message}
              required
            >
              {(control) => (
                <div className="relative">
                  <LockIcon className={FIELD_ICON} aria-hidden="true" />
                  <Input
                    {...control}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="pr-12 pl-10 md:h-11"
                    {...register('password')}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="absolute top-1/2 right-1 -translate-y-1/2 md:size-9"
                    aria-label={
                      showPassword ? 'Ocultar senha' : 'Mostrar senha'
                    }
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((current) => !current)}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </Button>
                </div>
              )}
            </FormField>

            <Button
              type="submit"
              className="mt-1 h-11 w-full text-base md:h-11"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <LoaderCircleIcon
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  Entrando…
                </>
              ) : (
                <>
                  Entrar
                  <ArrowRightIcon aria-hidden="true" />
                </>
              )}
            </Button>
          </form>

          <p className="text-muted-foreground mt-8 flex items-center justify-center gap-1.5 text-xs">
            <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
            Acesso restrito. Senhas guardadas com criptografia.
          </p>
        </div>
      </section>
    </main>
  );
}
