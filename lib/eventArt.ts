/**
 * Geometria das ilustrações do aviso de evento (components/events/art).
 *
 * As três artes seguem a mesma gramática: o tracejado marca o que o mercado
 * esperava, o desenho termina no que aconteceu e a chave à direita mede a
 * distância entre os dois, que é a surpresa. Coordenadas no viewBox de ART.
 */

export const ART = { width: 400, height: 210, ground: 196 } as const;

/** Distância vertical mínima entre dois rótulos de nível. */
export const LABEL_GAP = 13;

/**
 * Copom: pixels por ponto percentual de Selic. A barra não começa no zero
 * (há uma quebra de eixo); só a parte de cima está em escala.
 */
export const COPOM_PX_PER_PP = 70;

export interface CopomLayout {
  /** Topo da barra antes da decisão. */
  before: number;
  /** Nível que o mercado esperava. */
  expected: number;
  /** Nível decidido. */
  realized: number;
}

/** Recebe as variações da Selic (decimais): esperada e decidida. */
export function copomLayout(kind: 'selicCut' | 'selicHike', expectedMove: number, realizedMove: number): CopomLayout {
  // Corte: a barra começa alta e perde o pedaço de cima. Alta: começa baixa e ganha um bloco.
  const before = kind === 'selicCut' ? 46 : 126;
  const y = (move: number) => before - move * 100 * COPOM_PX_PER_PP;
  return { before, expected: y(expectedMove), realized: y(realizedMove) };
}

export const BALLOON = {
  cx: 200,
  /** Ponto onde o balão é amarrado: a base dele. */
  knotY: 170,
  /** Raio vertical do maior dos dois balões (esperado ou realizado). */
  maxRadius: 74,
  minRadius: 7,
  /** Largura sobre altura. */
  aspect: 0.86,
} as const;

export interface BalloonShape {
  rx: number;
  ry: number;
  cy: number;
  /** y do topo do balão. */
  top: number;
}

/**
 * IPCA: o raio é proporcional à inflação do mês. O maior dos dois valores
 * ocupa o espaço todo, para a diferença (a surpresa) ficar visível. Deflação
 * vira um balão murcho, no raio mínimo.
 */
export function balloonLayout(expected: number, realized: number): { expected: BalloonShape; realized: BalloonShape } {
  const largest = Math.max(expected, realized, 1e-6);
  const shape = (value: number): BalloonShape => {
    const ry = Math.max(BALLOON.minRadius, (Math.max(value, 0) / largest) * BALLOON.maxRadius);
    return { rx: ry * BALLOON.aspect, ry, cy: BALLOON.knotY - ry, top: BALLOON.knotY - 2 * ry };
  };
  return { expected: shape(expected), realized: shape(realized) };
}

export const NOTE = { cx: 200, width: 140, height: 62 } as const;

/** Câmbio: pixels por 1% de variação do dólar. */
export const DOLLAR_PX_PER_PCT = 22;

/**
 * Centro vertical da cédula antes e depois do evento. O trajeto fica
 * centrado no quadro, para movimentos pequenos não sobrar espaço só de um lado.
 */
export function dollarLayout(move: number): { before: number; realized: number } {
  const middle = ART.ground / 2;
  const top = NOTE.height / 2 + 4;
  const bottom = ART.ground - NOTE.height / 2;
  const clamp = (y: number) => Math.min(bottom, Math.max(top, y));
  const half = (move * 100 * DOLLAR_PX_PER_PCT) / 2;
  return { before: clamp(middle + half), realized: clamp(middle - half) };
}

/**
 * Afasta dois rótulos que ficariam um sobre o outro, mantendo a ordem e o
 * ponto médio. Devolve as posições na mesma ordem em que vieram.
 */
export function spreadLabels(a: number, b: number, gap = LABEL_GAP): [number, number] {
  const distance = Math.abs(a - b);
  if (distance >= gap) return [a, b];
  const middle = (a + b) / 2;
  const half = gap / 2;
  return a <= b ? [middle - half, middle + half] : [middle + half, middle - half];
}
