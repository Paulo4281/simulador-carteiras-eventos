/** Junta classes CSS, ignorando valores falsos. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/** Classe de cor para alta, baixa ou estável (considera o arredondamento exibido). */
export function tone(value: number, digits = 2): 'up' | 'down' | 'flat' {
  if (Math.round(Math.abs(value) * 100 * 10 ** digits) === 0) return 'flat';
  return value > 0 ? 'up' : 'down';
}

export const DEFAULT_SEED = 4281;

export function parseSeed(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 && value < 4294967296 ? value : null;
}

export function pluralDays(n: number): string {
  return n === 1 ? '1 dia útil' : `${n} dias úteis`;
}
