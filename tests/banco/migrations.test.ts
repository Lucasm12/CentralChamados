import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  criarBanco,
  criarBancoVazio,
  criarUsuario,
  lerMigrations,
} from './supabase-simulado';

describe('migrations', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await criarBanco();
  });

  afterAll(async () => {
    await db.close();
  });

  it('cada migration pode rodar duas vezes seguidas sem erro (idempotente)', async () => {
    const vazio = await criarBancoVazio();
    try {
      for (const sql of lerMigrations()) {
        await vazio.exec(sql);
        await expect(vazio.exec(sql)).resolves.toBeDefined();
      }
    } finally {
      await vazio.close();
    }
  });

  it('a migration do cofre para se houver ambiente de desenvolvimento cadastrado', async () => {
    const [inicial, cofre] = lerMigrations();
    const antigo = await criarBancoVazio();
    try {
      await antigo.exec(inicial);
      const dono = await criarUsuario(antigo);
      await antigo.query(
        `WITH s AS (
           INSERT INTO public.systems (name, created_by) VALUES ('Legado', $1) RETURNING id
         )
         INSERT INTO public.environments (system_id, kind, name, url, created_by)
         SELECT id, 'desenvolvimento', 'Portal', 'https://dev.exemplo.gov.br', $1 FROM s`,
        [dono]
      );
      await expect(antigo.exec(cofre)).rejects.toThrow(
        /ambientes de desenvolvimento/
      );
    } finally {
      await antigo.close();
    }
  });

  it('cria o perfil com o nome informado no cadastro', async () => {
    const id = await criarUsuario(db, { name: 'Maria Teste' });
    const { rows } = await db.query<{ name: string; role: string }>(
      'SELECT name, role FROM public.profiles WHERE id = $1',
      [id]
    );
    expect(rows[0]).toEqual({ name: 'Maria Teste', role: 'member' });
  });

  it('usa o início do e-mail como nome quando o cadastro não tem nome', async () => {
    const id = await criarUsuario(db, { email: 'joao.silva@exemplo.gov.br' });
    const { rows } = await db.query<{ name: string }>(
      'SELECT name FROM public.profiles WHERE id = $1',
      [id]
    );
    expect(rows[0].name).toBe('joao.silva');
  });

  it('liga o RLS em todas as tabelas', async () => {
    const { rows } = await db.query<{
      relname: string;
      relrowsecurity: boolean;
    }>(
      `SELECT c.relname, c.relrowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind = 'r' AND n.nspname IN ('public', 'privado')`
    );
    expect(rows.map((r) => r.relname).sort()).toEqual([
      'audit_logs',
      'environment_credentials',
      'environments',
      'profiles',
      'systems',
      'ticket_environments',
      'tickets',
    ]);
    for (const row of rows) {
      expect(row.relrowsecurity, row.relname).toBe(true);
    }
  });

  it('a tabela de credenciais não tem coluna de senha', async () => {
    const { rows } = await db.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'environment_credentials'`
    );
    const colunas = rows.map((r) => r.column_name);
    expect(colunas).toContain('secret_id');
    expect(colunas.some((c) => /password|senha/.test(c))).toBe(false);
  });
});
