import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  comoUsuario,
  criarAmbiente,
  criarBanco,
  criarCredencial,
  criarSistema,
  criarUsuario,
  revelarSenha,
} from './supabase-simulado';

describe('cofre de senhas', () => {
  let db: PGlite;
  let autor: string;
  let colega: string;
  let admin: string;
  let sistema: string;
  let ambiente: string;

  beforeAll(async () => {
    db = await criarBanco();
    autor = await criarUsuario(db, { name: 'Autor' });
    colega = await criarUsuario(db, { name: 'Colega' });
    admin = await criarUsuario(db, { name: 'Admin', role: 'admin' });
    sistema = await criarSistema(db, autor);
    ambiente = await criarAmbiente(db, autor, sistema, 'producao');
  });

  afterAll(async () => {
    await db.close();
  });

  async function segredoDa(credentialId: string): Promise<string | null> {
    const { rows } = await db.query<{ secret: string }>(
      `SELECT s.secret
         FROM public.environment_credentials c
         JOIN vault.secrets s ON s.id = c.secret_id
        WHERE c.id = $1`,
      [credentialId]
    );
    return rows[0]?.secret ?? null;
  }

  async function quantidadeDeSegredos(): Promise<number> {
    const { rows } = await db.query<{ total: number }>(
      'SELECT count(*)::int AS total FROM vault.secrets'
    );
    return rows[0].total;
  }

  it('guarda a senha no Vault e a credencial com o autor', async () => {
    const id = await criarCredencial(db, autor, ambiente, 'Prod@2026');
    expect(await segredoDa(id)).toBe('Prod@2026');
    const { rows } = await db.query<{ created_by: string; username: string }>(
      'SELECT created_by, username FROM public.environment_credentials WHERE id = $1',
      [id]
    );
    expect(rows[0]).toEqual({ created_by: autor, username: 'gestor.teste' });
  });

  it('qualquer pessoa logada revela a senha', async () => {
    const id = await criarCredencial(db, autor, ambiente, 'Revela@1');
    expect(await revelarSenha(db, colega, id)).toBe('Revela@1');
  });

  it('registra na auditoria quem revelou a senha', async () => {
    const id = await criarCredencial(db, autor, ambiente);
    await revelarSenha(db, colega, id);
    const { rows } = await db.query<{ user_id: string }>(
      `SELECT user_id FROM privado.audit_logs
        WHERE table_name = 'environment_credentials' AND record_id = $1 AND action = 'REVEAL'`,
      [id]
    );
    expect(rows).toEqual([{ user_id: colega }]);
  });

  it('usuário sem login não revela senha', async () => {
    const id = await criarCredencial(db, autor, ambiente);
    await expect(revelarSenha(db, null, id)).rejects.toThrow(
      /permission denied/
    );
  });

  it('usuário sem login não cria credencial', async () => {
    await expect(criarCredencial(db, null, ambiente)).rejects.toThrow(
      /permission denied/
    );
  });

  it('usuário sem login não lê as credenciais', async () => {
    await expect(
      comoUsuario(db, null, (tx) =>
        tx.query('SELECT id FROM public.environment_credentials')
      )
    ).rejects.toThrow(/permission denied/);
  });

  it('usuário logado não lê o id do segredo', async () => {
    await expect(
      comoUsuario(db, colega, (tx) =>
        tx.query('SELECT secret_id FROM public.environment_credentials')
      )
    ).rejects.toThrow(/permission denied/);
  });

  it('usuário logado não lê o Vault direto', async () => {
    await expect(
      comoUsuario(db, colega, (tx) =>
        tx.query('SELECT decrypted_secret FROM vault.decrypted_secrets')
      )
    ).rejects.toThrow(/permission denied/);
  });

  it('usuário logado não grava credencial direto na tabela', async () => {
    await expect(
      comoUsuario(db, colega, (tx) =>
        tx.query(
          `INSERT INTO public.environment_credentials (environment_id, label, username, secret_id)
           VALUES ($1, 'x', 'y', gen_random_uuid())`,
          [ambiente]
        )
      )
    ).rejects.toThrow(/permission denied/);
  });

  it('exige a senha ao criar', async () => {
    await expect(criarCredencial(db, autor, ambiente, '')).rejects.toThrow(
      /credential_password_required/
    );
  });

  it('recusa senha acima de 500 caracteres', async () => {
    await expect(
      criarCredencial(db, autor, ambiente, 'x'.repeat(501))
    ).rejects.toThrow(/credential_password_too_long/);
  });

  it('avisa quando o ambiente não existe', async () => {
    await expect(
      criarCredencial(db, autor, '00000000-0000-4000-8000-000000000000')
    ).rejects.toThrow(/environment_not_found/);
  });

  it('não deixa segredo órfão quando a credencial é recusada', async () => {
    const antes = await quantidadeDeSegredos();
    await expect(
      comoUsuario(db, autor, (tx) =>
        tx.query(
          `SELECT public.create_credential($1, '', 'usuario', 'Senha@1', '')`,
          [ambiente]
        )
      )
    ).rejects.toThrow(/ck_environment_credentials_label/);
    expect(await quantidadeDeSegredos()).toBe(antes);
  });

  it('ao editar sem senha, mantém a senha atual', async () => {
    const id = await criarCredencial(db, autor, ambiente, 'Mantem@1');
    await comoUsuario(db, colega, (tx) =>
      tx.query(
        `SELECT public.update_credential($1, 'Novo rótulo', 'novo.usuario', NULL, 'obs')`,
        [id]
      )
    );
    expect(await segredoDa(id)).toBe('Mantem@1');
    const { rows } = await db.query<{
      label: string;
      username: string;
      updated_by: string;
    }>(
      'SELECT label, username, updated_by FROM public.environment_credentials WHERE id = $1',
      [id]
    );
    expect(rows[0]).toEqual({
      label: 'Novo rótulo',
      username: 'novo.usuario',
      updated_by: colega,
    });
  });

  it('ao editar com senha nova, troca a senha e registra na auditoria', async () => {
    const id = await criarCredencial(db, autor, ambiente, 'Antiga@1');
    await comoUsuario(db, colega, (tx) =>
      tx.query(
        `SELECT public.update_credential($1, 'Perfil gestor', 'gestor.teste', 'Nova@2', '')`,
        [id]
      )
    );
    expect(await segredoDa(id)).toBe('Nova@2');
    const { rows } = await db.query<{ changed_columns: string[] }>(
      `SELECT changed_columns FROM privado.audit_logs
        WHERE record_id = $1 AND action = 'UPDATE' AND 'password' = ANY (changed_columns)`,
      [id]
    );
    expect(rows).toHaveLength(1);
  });

  it('colega não exclui credencial criada por outro', async () => {
    const id = await criarCredencial(db, autor, ambiente);
    const resultado = await comoUsuario(db, colega, (tx) =>
      tx.query('DELETE FROM public.environment_credentials WHERE id = $1', [id])
    );
    expect(resultado.affectedRows).toBe(0);
    expect(await segredoDa(id)).not.toBeNull();
  });

  it('excluir a credencial apaga a senha do Vault', async () => {
    const id = await criarCredencial(db, autor, ambiente, 'Apagar@1');
    const antes = await quantidadeDeSegredos();
    await comoUsuario(db, admin, (tx) =>
      tx.query('DELETE FROM public.environment_credentials WHERE id = $1', [id])
    );
    expect(await quantidadeDeSegredos()).toBe(antes - 1);
  });

  it('excluir o ambiente apaga as credenciais e as senhas do Vault', async () => {
    const outroAmbiente = await criarAmbiente(
      db,
      autor,
      sistema,
      'homologacao'
    );
    await criarCredencial(db, autor, outroAmbiente);
    await criarCredencial(db, autor, outroAmbiente);
    const antes = await quantidadeDeSegredos();
    await comoUsuario(db, autor, (tx) =>
      tx.query('DELETE FROM public.environments WHERE id = $1', [outroAmbiente])
    );
    expect(await quantidadeDeSegredos()).toBe(antes - 2);
  });
});
