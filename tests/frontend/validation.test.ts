import { describe, expect, it } from 'vitest';
import {
  changePasswordSchema,
  credentialCreateSchema,
  credentialUpdateSchema,
  environmentSchema,
  loginSchema,
  ticketSchema,
  type CredentialInput,
  type TicketInput,
} from '@/lib/validation';

const chamadoValido: TicketInput = {
  code: '1234',
  title: 'Ajustar filtro de data',
  environment_ids: ['ambiente-1'],
};

const credencialValida: CredentialInput = {
  label: 'Administrador',
  username: 'admin.teste',
  password: 'Senha@Teste1',
  notes: '',
};

function errosDe(resultado: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return Object.fromEntries(
    (resultado.error?.issues ?? []).map((issue) => [
      issue.path.join('.'),
      issue.message,
    ])
  );
}

describe('ticketSchema', () => {
  it('aceita chamado com número, título e um ambiente', () => {
    expect(ticketSchema.safeParse(chamadoValido).success).toBe(true);
  });

  it('tira espaços das pontas dos textos', () => {
    const resultado = ticketSchema.parse({
      ...chamadoValido,
      code: '  1234  ',
      title: '  Ajustar filtro  ',
    });
    expect(resultado).toMatchObject({
      code: '1234',
      title: 'Ajustar filtro',
    });
  });

  it('exige número e título', () => {
    const erros = errosDe(
      ticketSchema.safeParse({ ...chamadoValido, code: ' ', title: '' })
    );
    expect(erros).toMatchObject({
      code: 'Informe o número do chamado.',
      title: 'O título precisa ter pelo menos 3 caracteres.',
    });
  });

  it('exige pelo menos um ambiente', () => {
    const erros = errosDe(
      ticketSchema.safeParse({ ...chamadoValido, environment_ids: [] })
    );
    expect(erros.environment_ids).toBe('Escolha pelo menos um ambiente.');
  });

  it('aceita 20 ambientes e recusa 21', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `a-${i}`);
    expect(
      ticketSchema.safeParse({ ...chamadoValido, environment_ids: ids(20) })
        .success
    ).toBe(true);
    const erros = errosDe(
      ticketSchema.safeParse({ ...chamadoValido, environment_ids: ids(21) })
    );
    expect(erros.environment_ids).toBe('Escolha no máximo 20 ambientes.');
  });

  it('recusa número acima de 40 e título acima de 200 caracteres', () => {
    const erros = errosDe(
      ticketSchema.safeParse({
        ...chamadoValido,
        code: '1'.repeat(41),
        title: 'a'.repeat(201),
      })
    );
    expect(erros).toMatchObject({
      code: 'Use no máximo 40 caracteres.',
      title: 'Use no máximo 200 caracteres.',
    });
  });
});

describe('environmentSchema', () => {
  const ambiente = {
    kind: 'homologacao',
    name: 'Portal',
    url: 'https://hom.exemplo.gov.br',
    notes: 'Precisa de VPN',
  };

  it('aceita ambiente completo', () => {
    expect(environmentSchema.safeParse(ambiente).success).toBe(true);
  });

  it('exige o link do ambiente', () => {
    const erros = errosDe(
      environmentSchema.safeParse({ ...ambiente, url: '' })
    );
    expect(erros.url).toBe('Informe o link.');
  });

  it('recusa link javascript:', () => {
    const erros = errosDe(
      environmentSchema.safeParse({ ...ambiente, url: 'javascript:alert(1)' })
    );
    expect(erros.url).toBe(
      'Informe um link que comece com http:// ou https://.'
    );
  });

  it('aceita só homologação e produção', () => {
    expect(
      environmentSchema.safeParse({ ...ambiente, kind: 'producao' }).success
    ).toBe(true);
    expect(
      environmentSchema.safeParse({ ...ambiente, kind: 'desenvolvimento' })
        .success
    ).toBe(false);
  });
});

describe('credentialCreateSchema', () => {
  it('aceita credencial completa', () => {
    expect(credentialCreateSchema.safeParse(credencialValida).success).toBe(
      true
    );
  });

  it('exige identificação, usuário e senha', () => {
    const erros = errosDe(
      credentialCreateSchema.safeParse({
        label: ' ',
        username: '',
        password: '',
        notes: '',
      })
    );
    expect(erros).toMatchObject({
      label: 'Informe a identificação.',
      username: 'Informe o usuário.',
      password: 'Informe a senha.',
    });
  });

  it('não tira os espaços da senha', () => {
    const resultado = credentialCreateSchema.parse({
      ...credencialValida,
      password: '  com espaço  ',
    });
    expect(resultado.password).toBe('  com espaço  ');
  });

  it('aceita senha de 500 caracteres e recusa 501', () => {
    expect(
      credentialCreateSchema.safeParse({
        ...credencialValida,
        password: 'x'.repeat(500),
      }).success
    ).toBe(true);
    const erros = errosDe(
      credentialCreateSchema.safeParse({
        ...credencialValida,
        password: 'x'.repeat(501),
      })
    );
    expect(erros.password).toBe('Use no máximo 500 caracteres.');
  });
});

describe('credentialUpdateSchema', () => {
  it('aceita senha em branco para manter a atual', () => {
    expect(
      credentialUpdateSchema.safeParse({ ...credencialValida, password: '' })
        .success
    ).toBe(true);
  });

  it('continua exigindo identificação e usuário', () => {
    const erros = errosDe(
      credentialUpdateSchema.safeParse({
        ...credencialValida,
        label: '',
        username: '',
      })
    );
    expect(erros).toMatchObject({
      label: 'Informe a identificação.',
      username: 'Informe o usuário.',
    });
  });
});

describe('loginSchema', () => {
  it('recusa e-mail inválido', () => {
    const erros = errosDe(
      loginSchema.safeParse({ email: 'fulano', password: 'x' })
    );
    expect(erros.email).toBe('Informe um e-mail válido.');
  });

  it('pede e-mail e senha', () => {
    const erros = errosDe(loginSchema.safeParse({ email: '', password: '' }));
    expect(erros).toMatchObject({
      email: 'Informe o e-mail.',
      password: 'Informe a senha.',
    });
  });
});

describe('changePasswordSchema', () => {
  it('exige pelo menos 8 caracteres na nova senha', () => {
    const erros = errosDe(
      changePasswordSchema.safeParse({
        currentPassword: 'atual-123',
        newPassword: 'curta',
        confirmPassword: 'curta',
      })
    );
    expect(erros.newPassword).toBe(
      'A nova senha precisa ter pelo menos 8 caracteres.'
    );
  });

  it('avisa quando a confirmação não confere', () => {
    const erros = errosDe(
      changePasswordSchema.safeParse({
        currentPassword: 'atual-123',
        newPassword: 'nova-senha-123',
        confirmPassword: 'outra-senha-123',
      })
    );
    expect(erros.confirmPassword).toBe('As senhas não conferem.');
  });

  it('não aceita a mesma senha atual', () => {
    const erros = errosDe(
      changePasswordSchema.safeParse({
        currentPassword: 'mesma-senha-123',
        newPassword: 'mesma-senha-123',
        confirmPassword: 'mesma-senha-123',
      })
    );
    expect(erros.newPassword).toBe(
      'A nova senha precisa ser diferente da atual.'
    );
  });
});
