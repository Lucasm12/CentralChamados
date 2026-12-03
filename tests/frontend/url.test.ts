import { describe, expect, it } from 'vitest';
import { isHttpUrl, shortUrl } from '@/lib/url';

describe('isHttpUrl', () => {
  it.each([
    'https://hom.exemplo.gov.br',
    'http://10.0.0.5:8080/app',
    'https://sistema.exemplo.gov.br/tela?id=1#aba',
  ])('aceita %s', (url) => {
    expect(isHttpUrl(url)).toBe(true);
  });

  it.each([
    '',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://exemplo.gov.br',
    'hom.exemplo.gov.br',
    'https://',
    'https://exemplo .gov.br',
  ])('recusa %j', (url) => {
    expect(isHttpUrl(url)).toBe(false);
  });
});

describe('shortUrl', () => {
  it('tira o protocolo e a barra final', () => {
    expect(shortUrl('https://hom.exemplo.gov.br/')).toBe('hom.exemplo.gov.br');
  });

  it('mantém o caminho', () => {
    expect(shortUrl('http://exemplo.gov.br/app/tela')).toBe(
      'exemplo.gov.br/app/tela'
    );
  });
});
