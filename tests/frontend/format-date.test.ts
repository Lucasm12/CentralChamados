import { describe, expect, it } from 'vitest';
import { formatRelative } from '@/lib/format-date';

describe('formatRelative', () => {
  const agora = new Date('2026-12-03T15:00:00Z');

  it('mostra "agora" para menos de um minuto', () => {
    expect(formatRelative('2026-12-03T14:59:30Z', agora)).toBe('agora');
  });

  it('mostra minutos', () => {
    expect(formatRelative('2026-12-03T14:55:00Z', agora)).toBe('há 5 minutos');
  });

  it('mostra horas', () => {
    expect(formatRelative('2026-12-03T12:00:00Z', agora)).toBe('há 3 horas');
  });

  it('mostra "ontem"', () => {
    expect(formatRelative('2026-12-02T15:00:00Z', agora)).toBe('ontem');
  });
});
