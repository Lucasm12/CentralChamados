import { describe, expect, it } from 'vitest';
import {
  compareEnvironments,
  compareLinkedEnvironments,
  withSortedCredentials,
} from '@/lib/sort-environments';
import type { Credential, EnvironmentKind, LinkedEnvironment } from '@/types';

function ambiente(
  system: string,
  kind: EnvironmentKind,
  name: string
): LinkedEnvironment {
  return {
    id: `${system}-${kind}-${name}`,
    system_id: system,
    kind,
    name,
    url: 'https://exemplo.gov.br',
    notes: '',
    created_by: 'pessoa-1',
    credentials: [],
    system: { id: system, name: system },
  };
}

function credencial(label: string): Credential {
  return {
    id: label,
    environment_id: 'ambiente-1',
    label,
    username: 'teste',
    notes: '',
    created_by: 'pessoa-1',
  };
}

const nomes = (lista: LinkedEnvironment[]) =>
  lista.map((env) => `${env.system?.name}/${env.kind}/${env.name}`);

describe('compareEnvironments', () => {
  it('põe homologação antes de produção e depois ordena pelo nome', () => {
    const lista = [
      ambiente('S', 'producao', 'Portal'),
      ambiente('S', 'homologacao', 'Portal'),
      ambiente('S', 'homologacao', 'API'),
    ].sort(compareEnvironments);
    expect(nomes(lista)).toEqual([
      'S/homologacao/API',
      'S/homologacao/Portal',
      'S/producao/Portal',
    ]);
  });
});

describe('compareLinkedEnvironments', () => {
  it('agrupa por sistema em ordem alfabética, com acento', () => {
    const lista = [
      ambiente('Saúde', 'producao', 'Portal'),
      ambiente('Agenda', 'producao', 'Portal'),
      ambiente('Saúde', 'homologacao', 'Portal'),
      ambiente('Ônibus', 'homologacao', 'App'),
    ].sort(compareLinkedEnvironments);
    expect(nomes(lista)).toEqual([
      'Agenda/producao/Portal',
      'Ônibus/homologacao/App',
      'Saúde/homologacao/Portal',
      'Saúde/producao/Portal',
    ]);
  });
});

describe('withSortedCredentials', () => {
  it('ordena as credenciais pela identificação sem alterar o original', () => {
    const original = {
      ...ambiente('S', 'homologacao', 'Portal'),
      credentials: [credencial('Usuário'), credencial('Administrador')],
    };
    const ordenado = withSortedCredentials(original);
    expect(ordenado.credentials.map((c) => c.label)).toEqual([
      'Administrador',
      'Usuário',
    ]);
    expect(original.credentials.map((c) => c.label)).toEqual([
      'Usuário',
      'Administrador',
    ]);
  });
});
