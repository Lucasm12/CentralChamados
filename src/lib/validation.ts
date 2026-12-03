import { z } from 'zod';
import { isHttpUrl } from './url';

// As mesmas regras estão no banco (CHECK e funções); aqui servem para avisar antes de enviar.

const URL_MESSAGE = 'Informe um link que comece com http:// ou https://.';

function maxText(max: number) {
  return z.string().trim().max(max, `Use no máximo ${max} caracteres.`);
}

const optionalUrl = maxText(500).refine(
  (value) => value === '' || isHttpUrl(value),
  URL_MESSAGE
);

const requiredUrl = maxText(500)
  .min(1, 'Informe o link.')
  .refine((value) => value === '' || isHttpUrl(value), URL_MESSAGE);

export const MAX_TICKET_ENVIRONMENTS = 20;

export const ticketSchema = z.object({
  code: maxText(40).min(1, 'Informe o número do chamado.'),
  title: maxText(200).min(3, 'O título precisa ter pelo menos 3 caracteres.'),
  environment_ids: z
    .array(z.string())
    .min(1, 'Escolha pelo menos um ambiente.')
    .max(
      MAX_TICKET_ENVIRONMENTS,
      `Escolha no máximo ${MAX_TICKET_ENVIRONMENTS} ambientes.`
    ),
});

export type TicketInput = z.infer<typeof ticketSchema>;

export const systemSchema = z.object({
  name: maxText(80).min(2, 'O nome precisa ter pelo menos 2 caracteres.'),
  description: maxText(300),
  repository_url: optionalUrl,
});

export type SystemInput = z.infer<typeof systemSchema>;

export const environmentSchema = z.object({
  kind: z.enum(['homologacao', 'producao']),
  name: maxText(80).min(2, 'O nome precisa ter pelo menos 2 caracteres.'),
  url: requiredUrl,
  notes: maxText(1000),
});

export type EnvironmentInput = z.infer<typeof environmentSchema>;

export const MAX_PASSWORD_LENGTH = 500;

// A senha não passa por trim: espaço pode fazer parte dela.
const credentialFields = {
  label: maxText(80).min(1, 'Informe a identificação.'),
  username: maxText(200).min(1, 'Informe o usuário.'),
  notes: maxText(500),
};

/** Cadastro: a senha é obrigatória. */
export const credentialCreateSchema = z.object({
  ...credentialFields,
  password: z
    .string()
    .min(1, 'Informe a senha.')
    .max(
      MAX_PASSWORD_LENGTH,
      `Use no máximo ${MAX_PASSWORD_LENGTH} caracteres.`
    ),
});

/** Edição: senha em branco mantém a atual. */
export const credentialUpdateSchema = z.object({
  ...credentialFields,
  password: z
    .string()
    .max(
      MAX_PASSWORD_LENGTH,
      `Use no máximo ${MAX_PASSWORD_LENGTH} caracteres.`
    ),
});

export type CredentialInput = z.infer<typeof credentialUpdateSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Informe o e-mail.')
    .max(254, 'E-mail muito longo.')
    .pipe(z.email('Informe um e-mail válido.')),
  password: z.string().min(1, 'Informe a senha.').max(72, 'Senha muito longa.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const MIN_PASSWORD_LENGTH = 8;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual.'),
    newPassword: z
      .string()
      .min(
        MIN_PASSWORD_LENGTH,
        `A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`
      )
      .max(72, 'Use no máximo 72 caracteres.'),
    confirmPassword: z.string().min(1, 'Repita a nova senha.'),
  })
  .superRefine((value, ctx) => {
    if (value.newPassword !== value.confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'As senhas não conferem.',
      });
    }
    if (
      value.newPassword !== '' &&
      value.newPassword === value.currentPassword
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['newPassword'],
        message: 'A nova senha precisa ser diferente da atual.',
      });
    }
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const profileSchema = z.object({
  name: maxText(120).min(2, 'O nome precisa ter pelo menos 2 caracteres.'),
});

export type ProfileInput = z.infer<typeof profileSchema>;
