import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  comoUsuario,
  criarAmbiente,
  criarBanco,
  criarSistema,
  criarUsuario,
  salvarChamado,
} from './supabase-simulado';

describe('permissões (RLS)', () => {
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
    ambiente = await criarAmbiente(db, autor, sistema, 'homologacao');
  });

  afterAll(async () => {
    await db.close();
  });

  async function chamadoExiste(id: string): Promise<boolean> {
    const { rows } = await db.query(
      'SELECT 1 FROM public.tickets WHERE id = $1',
      [id]
    );
    return rows.length === 1;
  }

  it.each([
    'tickets',
    'ticket_environments',
    'systems',
    'environments',
    'profiles',
  ])('usuário sem login não lê %s', async (tabela) => {
    await expect(
      comoUsuario(db, null, (tx) => tx.query(`SELECT 1 FROM public.${tabela}`))
    ).rejects.toThrow(/permission denied/);
  });

  it('usuário sem login não salva chamado', async () => {
    await expect(
      comoUsuario(db, null, (tx) =>
        tx.query(
          "SELECT public.save_ticket(NULL, '1', 'Título', ARRAY[$1]::uuid[])",
          [ambiente]
        )
      )
    ).rejects.toThrow(/permission denied/);
  });

  it('usuário logado lê os chamados e vínculos de todos', async () => {
    const id = await salvarChamado(db, autor, [ambiente]);
    const { rows } = await comoUsuario(db, colega, (tx) =>
      tx.query(
        'SELECT environment_id FROM public.ticket_environments WHERE ticket_id = $1',
        [id]
      )
    );
    expect(rows).toEqual([{ environment_id: ambiente }]);
  });

  it('grava como autor o usuário logado, mesmo que outro id seja enviado', async () => {
    const { rows } = await comoUsuario(db, colega, (tx) =>
      tx.query<{ created_by: string }>(
        'INSERT INTO public.systems (name, created_by) VALUES ($1, $2) RETURNING created_by',
        ['Sistema forjado', autor]
      )
    );
    expect(rows[0].created_by).toBe(colega);
  });

  it('não deixa criar vínculo em nome de outra pessoa', async () => {
    const id = await salvarChamado(db, autor, [ambiente]);
    const outroAmbiente = await criarAmbiente(db, autor, sistema, 'producao');
    await expect(
      comoUsuario(db, colega, (tx) =>
        tx.query(
          `INSERT INTO public.ticket_environments (ticket_id, environment_id, created_by)
           VALUES ($1, $2, $3)`,
          [id, outroAmbiente, autor]
        )
      )
    ).rejects.toThrow(/row-level security/);
  });

  it('colega edita o chamado de outro e fica registrado como quem alterou', async () => {
    const id = await salvarChamado(db, autor, [ambiente], { code: 'PERM-1' });
    await salvarChamado(db, colega, [ambiente], {
      id,
      code: 'PERM-1',
      title: 'Título alterado',
    });
    const { rows } = await db.query<{ created_by: string; updated_by: string }>(
      'SELECT created_by, updated_by FROM public.tickets WHERE id = $1',
      [id]
    );
    expect(rows[0]).toEqual({ created_by: autor, updated_by: colega });
  });

  it('colega não exclui chamado criado por outro', async () => {
    const id = await salvarChamado(db, autor, [ambiente]);
    const resultado = await comoUsuario(db, colega, (tx) =>
      tx.query('DELETE FROM public.tickets WHERE id = $1', [id])
    );
    expect(resultado.affectedRows).toBe(0);
    expect(await chamadoExiste(id)).toBe(true);
  });

  it('autor exclui o próprio chamado', async () => {
    const id = await salvarChamado(db, autor, [ambiente]);
    await comoUsuario(db, autor, (tx) =>
      tx.query('DELETE FROM public.tickets WHERE id = $1', [id])
    );
    expect(await chamadoExiste(id)).toBe(false);
  });

  it('admin exclui chamado de qualquer pessoa', async () => {
    const id = await salvarChamado(db, autor, [ambiente]);
    await comoUsuario(db, admin, (tx) =>
      tx.query('DELETE FROM public.tickets WHERE id = $1', [id])
    );
    expect(await chamadoExiste(id)).toBe(false);
  });

  it('colega não exclui ambiente criado por outro', async () => {
    const outro = await criarAmbiente(db, autor, sistema, 'producao');
    const resultado = await comoUsuario(db, colega, (tx) =>
      tx.query('DELETE FROM public.environments WHERE id = $1', [outro])
    );
    expect(resultado.affectedRows).toBe(0);
  });

  it('usuário altera o próprio nome', async () => {
    const { rows } = await comoUsuario(db, colega, (tx) =>
      tx.query<{ name: string }>(
        "UPDATE public.profiles SET name = 'Colega Renomeado' WHERE id = $1 RETURNING name",
        [colega]
      )
    );
    expect(rows[0].name).toBe('Colega Renomeado');
  });

  it('usuário não altera o nome de outra pessoa', async () => {
    const resultado = await comoUsuario(db, colega, (tx) =>
      tx.query("UPDATE public.profiles SET name = 'Invasor' WHERE id = $1", [
        autor,
      ])
    );
    expect(resultado.affectedRows).toBe(0);
  });

  it('usuário não se promove a admin', async () => {
    await expect(
      comoUsuario(db, colega, (tx) =>
        tx.query("UPDATE public.profiles SET role = 'admin' WHERE id = $1", [
          colega,
        ])
      )
    ).rejects.toThrow(/permission denied/);
  });

  it('usuário logado não lê a auditoria', async () => {
    await expect(
      comoUsuario(db, admin, (tx) =>
        tx.query('SELECT * FROM privado.audit_logs')
      )
    ).rejects.toThrow(/permission denied/);
  });

  it('registra na auditoria o chamado e os vínculos', async () => {
    const id = await salvarChamado(db, autor, [ambiente], { code: 'AUD-1' });
    await salvarChamado(db, colega, [ambiente], {
      id,
      code: 'AUD-1',
      title: 'Novo título',
    });
    const { rows } = await db.query<{
      table_name: string;
      action: string;
      user_id: string;
      changed_columns: string[];
    }>(
      `SELECT table_name, action, user_id, changed_columns
         FROM privado.audit_logs
        WHERE record_id = $1
           OR record_id IN (SELECT id FROM public.ticket_environments WHERE ticket_id = $1)
        ORDER BY id`,
      [id]
    );
    expect(rows).toEqual([
      {
        table_name: 'tickets',
        action: 'INSERT',
        user_id: autor,
        changed_columns: [],
      },
      {
        table_name: 'ticket_environments',
        action: 'INSERT',
        user_id: autor,
        changed_columns: [],
      },
      {
        table_name: 'tickets',
        action: 'UPDATE',
        user_id: colega,
        changed_columns: ['title'],
      },
    ]);
  });
});
