import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError, loginErrorMessage, toFriendlyError } from '@/lib/errors';

describe('toFriendlyError', () => {
  beforeEach(() => {
    // O erro original vai para o console; nos testes, silencia.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('traduz número de chamado repetido para o campo certo', () => {
    const erro = {
      code: '23505',
      message:
        'duplicate key value violates unique constraint "uq_tickets_code"',
    };
    expect(toFriendlyError(erro)).toEqual({
      field: 'code',
      message: 'Já existe um chamado com este número.',
    });
  });

  it.each([
    ['ticket_environments_required', 'Escolha pelo menos um ambiente.'],
    ['ticket_environments_too_many', 'Escolha no máximo 20 ambientes.'],
  ])('mostra o erro %s no campo de ambientes', (raised, message) => {
    expect(toFriendlyError({ code: 'P0001', message: raised })).toEqual({
      field: 'environment_ids',
      message,
    });
  });

  it.each([
    ['credential_password_required', 'Informe a senha.'],
    ['credential_password_too_long', 'Use no máximo 500 caracteres.'],
  ])('mostra o erro %s no campo de senha', (raised, message) => {
    expect(toFriendlyError({ code: 'P0001', message: raised })).toEqual({
      field: 'password',
      message,
    });
  });

  it.each([
    'ticket_not_found',
    'credential_not_found',
    'environment_not_found',
  ])('pede para atualizar a página quando o registro sumiu (%s)', (raised) => {
    expect(toFriendlyError({ code: 'P0002', message: raised }).message).toBe(
      'Este registro não existe mais. Atualize a página.'
    );
  });

  it('explica por que não exclui ambiente vinculado a chamado', () => {
    const erro = {
      code: '23503',
      message:
        'update or delete on table "environments" violates foreign key constraint "ticket_environments_environment_id_fkey" on table "ticket_environments"',
      details: 'Key is still referenced from table "ticket_environments".',
    };
    expect(toFriendlyError(erro)).toEqual({
      message:
        'Há chamados vinculados a este ambiente. Desvincule-os dos chamados antes de excluir.',
    });
  });

  it('avisa no campo de ambientes quando um ambiente escolhido sumiu', () => {
    const erro = {
      code: '23503',
      message:
        'insert or update on table "ticket_environments" violates foreign key constraint "ticket_environments_environment_id_fkey"',
    };
    expect(toFriendlyError(erro)).toEqual({
      field: 'environment_ids',
      message:
        'Um dos ambientes escolhidos não existe mais. Atualize a página.',
    });
  });

  it('pede para entrar de novo quando a sessão acabou', () => {
    expect(
      toFriendlyError({ code: '42501', message: 'not_authenticated' }).message
    ).toBe('Sua sessão expirou. Entre novamente.');
  });

  it('usa mensagem por código quando não reconhece a constraint', () => {
    expect(
      toFriendlyError({ code: '42501', message: 'permission denied' }).message
    ).toBe('Você não tem permissão para esta ação.');
  });

  it('avisa quando não há conexão', () => {
    expect(toFriendlyError(new TypeError('Failed to fetch')).message).toMatch(
      /Não foi possível conectar/
    );
  });

  it('nunca devolve o texto técnico do banco', () => {
    const erro = {
      code: 'XX000',
      message: 'relation "vault.decrypted_secrets" does not exist',
    };
    const { message } = toFriendlyError(erro);
    expect(message).toBe('Não foi possível concluir a ação. Tente novamente.');
    expect(message).not.toMatch(/relation|vault|secrets/);
  });

  it('mantém a mensagem e o campo de um AppError', () => {
    expect(
      toFriendlyError(
        new AppError('A senha atual está incorreta.', 'currentPassword')
      )
    ).toEqual({
      message: 'A senha atual está incorreta.',
      field: 'currentPassword',
    });
  });
});

describe('loginErrorMessage', () => {
  it('não diz se o erro foi no e-mail ou na senha', () => {
    expect(
      loginErrorMessage({ code: 'invalid_credentials', status: 400 })
    ).toBe('E-mail ou senha inválidos.');
    expect(
      loginErrorMessage({ code: 'email_not_confirmed', status: 400 })
    ).toBe('E-mail ou senha inválidos.');
  });

  it('avisa sobre excesso de tentativas', () => {
    expect(
      loginErrorMessage({ code: 'over_request_rate_limit', status: 429 })
    ).toMatch(/Muitas tentativas/);
  });
});
