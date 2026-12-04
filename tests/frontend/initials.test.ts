import { describe, expect, it } from 'vitest';
import { getInitials } from '@/lib/initials';

describe('getInitials', () => {
  it('usa a primeira letra do primeiro e do último nome', () => {
    expect(getInitials('Ana Maria Lima')).toBe('AL');
  });

  it('usa uma letra só quando há um nome', () => {
    expect(getInitials('bruno')).toBe('B');
  });

  it('mantém acentos e ignora espaços sobrando', () => {
    expect(getInitials('  élida   ônix  ')).toBe('ÉÔ');
  });

  it('devolve ? quando não há nome', () => {
    expect(getInitials('')).toBe('?');
    expect(getInitials('   ')).toBe('?');
    expect(getInitials(null)).toBe('?');
    expect(getInitials(undefined)).toBe('?');
  });
});
