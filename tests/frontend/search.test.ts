import { describe, expect, it } from 'vitest';
import { sanitizeSearch } from '@/lib/search';

describe('sanitizeSearch', () => {
  it('tira espaços das pontas e junta espaços repetidos', () => {
    expect(sanitizeSearch('  filtro   de   data ')).toBe('filtro de data');
  });

  it('devolve vazio para busca só com espaços', () => {
    expect(sanitizeSearch('   ')).toBe('');
  });

  it('troca caracteres que quebrariam o filtro do PostgREST', () => {
    expect(sanitizeSearch('a,b.c:d(e)"f')).toBe('a_b_c_d_e__f');
  });

  it('não deixa o usuário montar outro filtro com vírgula e parênteses', () => {
    const resultado = sanitizeSearch('x*,status.eq.producao)');
    expect(resultado).not.toMatch(/[,()*.]/);
  });

  it('troca curingas do ILIKE digitados pelo usuário', () => {
    expect(sanitizeSearch('100%')).toBe('100_');
  });

  it('limita a 100 caracteres', () => {
    expect(sanitizeSearch('a'.repeat(150))).toHaveLength(100);
  });
});
