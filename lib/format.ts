/**
 * Formatação pt-BR. Recebe decimais (0.0044) e devolve texto ("0,44%").
 * Usa o sinal de menos tipográfico (−) para alinhar com o + em fonte mono.
 */

const MINUS = '−';
const formatters = new Map<string, Intl.NumberFormat>();

function formatter(minDigits: number, maxDigits: number): Intl.NumberFormat {
  const key = `${minDigits}:${maxDigits}`;
  let nf = formatters.get(key);
  if (!nf) {
    nf = new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: minDigits,
      maximumFractionDigits: maxDigits,
    });
    formatters.set(key, nf);
  }
  return nf;
}

/** Zera valores que arredondariam para zero, evitando "−0,00". */
function roundsToZero(value: number, digits: number): boolean {
  return Math.round(Math.abs(value) * 10 ** digits) === 0;
}

export function formatNumber(value: number, minDigits = 2, maxDigits = minDigits): string {
  if (roundsToZero(value, maxDigits)) return formatter(minDigits, maxDigits).format(0);
  const text = formatter(minDigits, maxDigits).format(Math.abs(value));
  return value < 0 ? `${MINUS}${text}` : text;
}

export function formatSigned(value: number, minDigits = 2, maxDigits = minDigits): string {
  if (roundsToZero(value, maxDigits)) return formatter(minDigits, maxDigits).format(0);
  const text = formatter(minDigits, maxDigits).format(Math.abs(value));
  return value < 0 ? `${MINUS}${text}` : `+${text}`;
}

/** Taxa anual: 0.105 → "10,50%". */
export function formatRate(rate: number, digits = 2): string {
  return `${formatNumber(rate * 100, digits)}%`;
}

/** Retorno com sinal: −0.0044 → "−0,44%". */
export function formatReturn(value: number, digits = 2): string {
  return `${formatSigned(value * 100, digits)}%`;
}

/** Percentual sem sinal: −0.023 → "2,30%". */
export function formatPercent(value: number, digits = 2): string {
  return `${formatNumber(Math.abs(value) * 100, digits)}%`;
}

/** Variação em p.p. com sinal, de 2 a 3 casas: 0.00175 → "+0,175 p.p.". */
export function formatPpChange(value: number, maxDigits = 3): string {
  return `${formatSigned(value * 100, 2, maxDigits)} p.p.`;
}

/** Variação em p.p. sem sinal: −0.005 → "0,50 p.p.". */
export function formatPp(value: number): string {
  return `${formatNumber(Math.abs(value) * 100, 2, 3)} p.p.`;
}

/** Valor em reais: 1234567.8 → "R$ 1.234.568". */
export function formatBRL(value: number, digits = 0): string {
  const text = formatNumber(value, digits);
  return text.startsWith(MINUS) ? `${MINUS}R$ ${text.slice(1)}` : `R$ ${text}`;
}

/** Variação em reais com sinal: −1312 → "−R$ 1.312". */
export function formatBRLChange(value: number, digits = 0): string {
  const text = formatSigned(value, digits);
  if (text.startsWith('+')) return `+R$ ${text.slice(1)}`;
  if (text.startsWith(MINUS)) return `${MINUS}R$ ${text.slice(1)}`;
  return `R$ ${text}`;
}

/** Cotação do dólar: 5.2 → "R$ 5,2000". */
export function formatUsdBrl(value: number): string {
  return `R$ ${formatNumber(value, 4)}`;
}

/** Índice inteiro: 125000 → "125.000". */
export function formatIndex(value: number): string {
  return formatNumber(value, 0);
}

/** Multiplicador: −0.3 → "−0,3". */
export function formatMultiplier(value: number, digits = 1): string {
  return formatNumber(value, digits);
}
