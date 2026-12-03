// Tipos de domínio. Os nomes dos campos seguem as colunas do banco (snake_case).

export type EnvironmentKind = 'homologacao' | 'producao';

export type Role = 'admin' | 'member';

export interface Profile {
  id: string;
  name: string;
  role: Role;
}

/** Referência curta a outro registro, usada nas listagens. */
export interface NamedRef {
  id: string;
  name: string;
}

/** Credencial de acesso a um ambiente. A senha não vem junto: é revelada sob demanda. */
export interface Credential {
  id: string;
  environment_id: string;
  label: string;
  username: string;
  notes: string;
  created_by: string;
}

export interface Environment {
  id: string;
  system_id: string;
  kind: EnvironmentKind;
  name: string;
  url: string;
  notes: string;
  created_by: string;
  credentials: Credential[];
}

/** Ambiente com o nome do sistema, para mostrar fora da tela de sistemas. */
export interface LinkedEnvironment extends Environment {
  system: NamedRef | null;
}

export interface System {
  id: string;
  name: string;
  description: string;
  repository_url: string;
  created_by: string;
  environments: Environment[];
}

export interface Ticket {
  id: string;
  code: string;
  title: string;
  created_by: string;
  created_at: string;
  last_activity_at: string;
  creator: NamedRef | null;
  updater: NamedRef | null;
  environments: LinkedEnvironment[];
}

export interface Page<T> {
  items: T[];
  total: number;
}
