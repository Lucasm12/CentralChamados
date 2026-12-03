const MAX_SEARCH_LENGTH = 100;

// Caracteres com significado no filtro `or=` do PostgREST ou no ILIKE.
const RESERVED = /[,.:()"'\\%*]/g;

/**
 * Prepara o texto da busca para o filtro do PostgREST.
 *
 * Troca os caracteres reservados por `_` (curinga de um caractere no ILIKE), assim
 * o usuário não quebra a sintaxe do filtro e a busca por "v1.2" continua achando "v1.2".
 */
export function sanitizeSearch(term: string): string {
  return term
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_SEARCH_LENGTH)
    .replace(RESERVED, '_');
}
