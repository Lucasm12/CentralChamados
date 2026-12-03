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

describe('chamados vinculados a ambientes', () => {
  let db: PGlite;
  let dev: string;
  let sistema: string;
  let homologacao: string;
  let producao: string;

  beforeAll(async () => {
    db = await criarBanco();
    dev = await criarUsuario(db, { name: 'Dev' });
    sistema = await criarSistema(db, dev);
    homologacao = await criarAmbiente(db, dev, sistema, 'homologacao');
    producao = await criarAmbiente(db, dev, sistema, 'producao');
  });

  afterAll(async () => {
    await db.close();
  });

  async function ambientesDo(ticketId: string): Promise<string[]> {
    const { rows } = await db.query<{ environment_id: string }>(
      'SELECT environment_id FROM public.ticket_environments WHERE ticket_id = $1',
      [ticketId]
    );
    return rows.map((r) => r.environment_id).sort();
  }

  it('cria o chamado já vinculado aos ambientes', async () => {
    const id = await salvarChamado(db, dev, [homologacao, producao]);
    expect(await ambientesDo(id)).toEqual([homologacao, producao].sort());
  });

  it('tira espaços das pontas do número e do título', async () => {
    const id = await salvarChamado(db, dev, [homologacao], {
      code: '  7001  ',
      title: '  Título com espaços  ',
    });
    const { rows } = await db.query<{ code: string; title: string }>(
      'SELECT code, title FROM public.tickets WHERE id = $1',
      [id]
    );
    expect(rows[0]).toEqual({ code: '7001', title: 'Título com espaços' });
  });

  it('exige pelo menos um ambiente', async () => {
    await expect(salvarChamado(db, dev, [])).rejects.toThrow(
      /ticket_environments_required/
    );
  });

  it('não aceita mais de 20 ambientes', async () => {
    const muitos = Array.from({ length: 21 }, () => homologacao);
    await expect(salvarChamado(db, dev, muitos)).rejects.toThrow(
      /ticket_environments_too_many/
    );
  });

  it('ignora ambiente repetido na lista', async () => {
    const id = await salvarChamado(db, dev, [homologacao, homologacao]);
    expect(await ambientesDo(id)).toEqual([homologacao]);
  });

  it('ao editar, troca os ambientes vinculados', async () => {
    const id = await salvarChamado(db, dev, [homologacao]);
    await salvarChamado(db, dev, [producao], { id, code: 'EDIT-1' });
    expect(await ambientesDo(id)).toEqual([producao]);
  });

  it('avisa quando o chamado a editar não existe', async () => {
    await expect(
      salvarChamado(db, dev, [homologacao], {
        id: '00000000-0000-4000-8000-000000000000',
      })
    ).rejects.toThrow(/ticket_not_found/);
  });

  it('recusa número de chamado repetido, sem diferenciar maiúsculas', async () => {
    await salvarChamado(db, dev, [homologacao], { code: 'GLPI-100' });
    await expect(
      salvarChamado(db, dev, [producao], { code: 'glpi-100' })
    ).rejects.toThrow(/uq_tickets_code/);
  });

  it('recusa ambiente que não existe', async () => {
    await expect(
      salvarChamado(db, dev, ['00000000-0000-4000-8000-000000000000'])
    ).rejects.toThrow(/ticket_environments_environment_id_fkey/);
  });

  it('desfaz tudo se o vínculo falhar (não sobra chamado sem ambiente)', async () => {
    await expect(
      salvarChamado(db, dev, ['00000000-0000-4000-8000-000000000000'], {
        code: 'ATOMICO-1',
      })
    ).rejects.toThrow();
    const { rows } = await db.query(
      "SELECT 1 FROM public.tickets WHERE code = 'ATOMICO-1'"
    );
    expect(rows).toHaveLength(0);
  });

  it('não exclui ambiente que está vinculado a chamado', async () => {
    const ambiente = await criarAmbiente(db, dev, sistema, 'homologacao');
    await salvarChamado(db, dev, [ambiente]);
    await expect(
      comoUsuario(db, dev, (tx) =>
        tx.query('DELETE FROM public.environments WHERE id = $1', [ambiente])
      )
    ).rejects.toThrow(/ticket_environments_environment_id_fkey/);
  });

  it('não exclui sistema com ambiente vinculado a chamado', async () => {
    const outroSistema = await criarSistema(db, dev);
    const ambiente = await criarAmbiente(db, dev, outroSistema, 'producao');
    await salvarChamado(db, dev, [ambiente]);
    await expect(
      comoUsuario(db, dev, (tx) =>
        tx.query('DELETE FROM public.systems WHERE id = $1', [outroSistema])
      )
    ).rejects.toThrow(/ticket_environments_environment_id_fkey/);
  });

  it('excluir o chamado remove os vínculos', async () => {
    const id = await salvarChamado(db, dev, [homologacao]);
    await comoUsuario(db, dev, (tx) =>
      tx.query('DELETE FROM public.tickets WHERE id = $1', [id])
    );
    expect(await ambientesDo(id)).toEqual([]);
  });

  it('recusa ambiente de desenvolvimento', async () => {
    await expect(
      comoUsuario(db, dev, (tx) =>
        tx.query(
          `INSERT INTO public.environments (system_id, kind, name, url)
           VALUES ($1, 'desenvolvimento', 'Dev', 'https://dev.exemplo.gov.br')`,
          [sistema]
        )
      )
    ).rejects.toThrow(/ck_environments_kind/);
  });
});
