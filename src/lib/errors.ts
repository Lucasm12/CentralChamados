/**
 * Traduz erros do Supabase em mensagens para o usuário, em português e sem
 * detalhe técnico. O erro original vai só para o console.
 */

export interface FriendlyError {
  message: string;
  /** Campo do formulário onde a mensagem deve aparecer, quando houver. */
  field?: string;
}

/** Erro de regra de negócio gerado pelo próprio app, já com mensagem amigável. */
export class AppError extends Error {
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = 'AppError';
    this.field = field;
  }
}

const GENERIC = 'Não foi possível concluir a ação. Tente novamente.';

const URL_FORMAT = 'Informe um link que comece com http:// ou https://.';

const GONE = 'Este registro não existe mais. Atualize a página.';

/** Mensagens por nome de constraint ou por erro levantado nas funções do banco. */
const CONSTRAINTS: Record<string, FriendlyError> = {
  uq_tickets_code: {
    field: 'code',
    message: 'Já existe um chamado com este número.',
  },
  uq_systems_name: {
    field: 'name',
    message: 'Já existe um sistema com este nome.',
  },
  uq_environments_system_kind_name: {
    field: 'name',
    message: 'Este sistema já tem um ambiente com este nome nesse tipo.',
  },
  ck_environments_url: { field: 'url', message: URL_FORMAT },
  ck_environments_kind: {
    field: 'kind',
    message: 'Escolha homologação ou produção.',
  },
  ck_systems_repository_url: { field: 'repository_url', message: URL_FORMAT },
  ck_environment_credentials_label: {
    field: 'label',
    message: 'Informe a identificação.',
  },
  ck_environment_credentials_username: {
    field: 'username',
    message: 'Informe o usuário.',
  },
  ticket_environments_required: {
    field: 'environment_ids',
    message: 'Escolha pelo menos um ambiente.',
  },
  ticket_environments_too_many: {
    field: 'environment_ids',
    message: 'Escolha no máximo 20 ambientes.',
  },
  credential_password_required: {
    field: 'password',
    message: 'Informe a senha.',
  },
  credential_password_too_long: {
    field: 'password',
    message: 'Use no máximo 500 caracteres.',
  },
  ticket_not_found: { message: GONE },
  credential_not_found: { message: GONE },
  environment_not_found: { message: GONE },
  not_authenticated: { message: 'Sua sessão expirou. Entre novamente.' },
};

const LINKED_ENVIRONMENT = 'ticket_environments_environment_id_fkey';

/** Mensagens por código de erro do Postgres / PostgREST. */
const CODES: Record<string, string> = {
  '22001': 'Um dos campos passou do tamanho máximo.',
  '23502': 'Preencha os campos obrigatórios.',
  '23514': 'Algum campo está com valor inválido. Revise o formulário.',
  '23505': 'Já existe um registro com esses dados.',
  '23503': 'Este registro está ligado a outros e não pode ser excluído.',
  '42501': 'Você não tem permissão para esta ação.',
  PGRST301: 'Sua sessão expirou. Entre novamente.',
  PGRST303: 'Sua sessão expirou. Entre novamente.',
};

function readString(source: unknown, key: string): string {
  if (typeof source === 'object' && source !== null && key in source) {
    const value = (source as Record<string, unknown>)[key];
    return typeof value === 'string' ? value : '';
  }
  return '';
}

export function toFriendlyError(error: unknown): FriendlyError {
  if (error instanceof AppError) {
    return { message: error.message, field: error.field };
  }

  console.error(error);

  if (error instanceof TypeError && /fetch/i.test(error.message)) {
    return {
      message:
        'Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.',
    };
  }

  const text = `${readString(error, 'message')} ${readString(error, 'details')}`;

  // A mesma FK aparece em dois casos: excluir ambiente vinculado ou vincular um que sumiu.
  if (text.includes(LINKED_ENVIRONMENT)) {
    return text.includes('update or delete')
      ? {
          message:
            'Há chamados vinculados a este ambiente. Desvincule-os dos chamados antes de excluir.',
        }
      : {
          field: 'environment_ids',
          message:
            'Um dos ambientes escolhidos não existe mais. Atualize a página.',
        };
  }

  for (const [constraint, friendly] of Object.entries(CONSTRAINTS)) {
    if (text.includes(constraint)) return friendly;
  }

  const code = readString(error, 'code');
  if (code in CODES) return { message: CODES[code] };

  return { message: GENERIC };
}

/** Mensagem do login: nunca diz se o erro foi no e-mail ou na senha. */
export function loginErrorMessage(error: unknown): string {
  const code = readString(error, 'code');
  const status = (error as { status?: number } | null)?.status;
  if (code === 'over_request_rate_limit' || status === 429) {
    return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  }
  if (error instanceof TypeError) {
    return toFriendlyError(error).message;
  }
  return 'E-mail ou senha inválidos.';
}
