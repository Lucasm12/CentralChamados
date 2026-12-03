/**
 * Supabase simulado para os testes de banco: um Postgres real (PGlite) com o mínimo
 * que as migrations esperam do Supabase — papéis anon/authenticated, auth.users,
 * auth.uid(), o Vault e os privilégios padrão que o Supabase dá às tabelas novas.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PGlite, type Transaction } from '@electric-sql/pglite';

const MIGRATIONS_DIR = path.resolve(
  import.meta.dirname,
  '../../supabase/migrations'
);

const SUPABASE_STUB = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;

  CREATE SCHEMA auth;
  CREATE TABLE auth.users (
    id                  uuid PRIMARY KEY,
    email               text,
    raw_user_meta_data  jsonb NOT NULL DEFAULT '{}'
  );
  -- Igual ao Supabase: o id do usuário vem do JWT da requisição.
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;

  -- Vault com as mesmas funções do Supabase. Aqui o segredo fica em texto aberto
  -- (no Supabase ele é criptografado); os testes conferem as regras de acesso.
  -- Como no Supabase, anon e authenticated não têm acesso ao schema vault.
  CREATE SCHEMA vault;
  CREATE TABLE vault.secrets (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name         text UNIQUE,
    description  text NOT NULL DEFAULT '',
    secret       text NOT NULL
  );
  CREATE VIEW vault.decrypted_secrets AS
    SELECT id, name, description, secret, secret AS decrypted_secret FROM vault.secrets;
  CREATE FUNCTION vault.create_secret(
    new_secret text, new_name text DEFAULT NULL, new_description text DEFAULT '',
    new_key_id uuid DEFAULT NULL
  ) RETURNS uuid LANGUAGE sql AS $$
    INSERT INTO vault.secrets (secret, name, description)
    VALUES (new_secret, new_name, new_description) RETURNING id
  $$;
  CREATE FUNCTION vault.update_secret(
    secret_id uuid, new_secret text DEFAULT NULL, new_name text DEFAULT NULL,
    new_description text DEFAULT NULL, new_key_id uuid DEFAULT NULL
  ) RETURNS void LANGUAGE sql AS $$
    UPDATE vault.secrets
       SET secret = COALESCE(new_secret, secret),
           name = COALESCE(new_name, name),
           description = COALESCE(new_description, description)
     WHERE id = secret_id
  $$;
  REVOKE ALL ON SCHEMA vault FROM PUBLIC;
  REVOKE ALL ON FUNCTION vault.create_secret(text, text, text, uuid) FROM PUBLIC;
  REVOKE ALL ON FUNCTION vault.update_secret(uuid, text, text, text, uuid) FROM PUBLIC;

  GRANT USAGE ON SCHEMA public TO anon, authenticated;
  -- O Supabase concede tudo às tabelas e funções novas; a migration precisa revogar.
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated;
`;

/** Conteúdo das migrations, na ordem dos nomes dos arquivos. */
export function lerMigrations(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((nome) => nome.endsWith('.sql'))
    .sort()
    .map((nome) => readFileSync(path.join(MIGRATIONS_DIR, nome), 'utf-8'));
}

/** Banco novo só com o Supabase simulado, sem migrations. */
export async function criarBancoVazio(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  return db;
}

/** Sobe um banco novo com o Supabase simulado e todas as migrations aplicadas. */
export async function criarBanco(): Promise<PGlite> {
  const db = await criarBancoVazio();
  for (const sql of lerMigrations()) {
    await db.exec(sql);
  }
  return db;
}

interface NovoUsuario {
  name?: string;
  email?: string;
  role?: 'admin' | 'member';
}

/** Cadastra um usuário no auth.users (o gatilho cria o perfil) e devolve o id. */
export async function criarUsuario(
  db: PGlite,
  { name, email, role = 'member' }: NovoUsuario = {}
): Promise<string> {
  const id = randomUUID();
  const metadata = name ? { name } : {};
  await db.query(
    'INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)',
    [id, email ?? `${id.slice(0, 8)}@exemplo.gov.br`, metadata]
  );
  if (role === 'admin') {
    await db.query("UPDATE public.profiles SET role = 'admin' WHERE id = $1", [
      id,
    ]);
  }
  return id;
}

/**
 * Executa `fn` como faria uma requisição da API do Supabase: papel `authenticated`
 * com o id do usuário no JWT, ou `anon` quando o usuário é nulo.
 */
export async function comoUsuario<T>(
  db: PGlite,
  userId: string | null,
  fn: (tx: Transaction) => Promise<T>
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`SET LOCAL ROLE ${userId ? 'authenticated' : 'anon'}`);
    await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [
      userId ?? '',
    ]);
    return fn(tx);
  });
}

/** Cria um sistema como o usuário informado e devolve o id. */
export async function criarSistema(
  db: PGlite,
  userId: string,
  name = `Sistema ${randomUUID().slice(0, 8)}`
): Promise<string> {
  return comoUsuario(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      'INSERT INTO public.systems (name) VALUES ($1) RETURNING id',
      [name]
    );
    return rows[0].id;
  });
}

/** Cria um ambiente no sistema e devolve o id. */
export async function criarAmbiente(
  db: PGlite,
  userId: string,
  systemId: string,
  kind: 'homologacao' | 'producao' = 'homologacao',
  name = `Portal ${randomUUID().slice(0, 8)}`
): Promise<string> {
  return comoUsuario(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `INSERT INTO public.environments (system_id, kind, name, url)
       VALUES ($1, $2, $3, 'https://hom.exemplo.gov.br') RETURNING id`,
      [systemId, kind, name]
    );
    return rows[0].id;
  });
}

/** Salva um chamado pela função save_ticket e devolve o id. */
export async function salvarChamado(
  db: PGlite,
  userId: string,
  environmentIds: string[],
  {
    id = null,
    code = randomUUID().slice(0, 8),
    title = 'Chamado de teste',
  }: { id?: string | null; code?: string; title?: string } = {}
): Promise<string> {
  return comoUsuario(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      'SELECT public.save_ticket($1, $2, $3, $4::uuid[]) AS id',
      [id, code, title, environmentIds]
    );
    return rows[0].id;
  });
}

/** Cria uma credencial pela função create_credential e devolve o id. */
export async function criarCredencial(
  db: PGlite,
  userId: string | null,
  environmentId: string,
  password = 'Senha@Teste1'
): Promise<string> {
  return comoUsuario(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `SELECT public.create_credential($1, 'Perfil gestor', 'gestor.teste', $2, '') AS id`,
      [environmentId, password]
    );
    return rows[0].id;
  });
}

/** Revela a senha da credencial como o usuário informado. */
export async function revelarSenha(
  db: PGlite,
  userId: string | null,
  credentialId: string
): Promise<string> {
  return comoUsuario(db, userId, async (tx) => {
    const { rows } = await tx.query<{ senha: string }>(
      'SELECT public.reveal_credential_password($1) AS senha',
      [credentialId]
    );
    return rows[0].senha;
  });
}
