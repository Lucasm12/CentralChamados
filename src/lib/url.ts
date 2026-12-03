// Mesma regra do banco (CHECK ... ~* '^https?://[^[:space:]]+$').
const HTTP_URL = /^https?:\/\/\S+$/i;

/**
 * Diz se o texto é um link http(s) seguro para abrir.
 * Bloqueia `javascript:`, `data:` e qualquer outro esquema.
 */
export function isHttpUrl(value: string): boolean {
  if (!HTTP_URL.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname !== ''
    );
  } catch {
    return false;
  }
}

/** Texto curto do link para exibir: domínio + caminho, sem o protocolo. */
export function shortUrl(value: string): string {
  return value.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}
