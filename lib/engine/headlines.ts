/**
 * Manchetes fictícias, no tom curto de um terminal de notícias.
 * A variante é sorteada pela seed; os números vêm do evento.
 */
import { formatNumber, formatPercent, formatPp, formatRate, formatUsdBrl } from '../format';
import type { RandomStream } from './rng';
import type { EventDraw, MarketState } from './types';

type Template = (v: HeadlineValues) => string;

interface HeadlineValues {
  realized: string;
  expected: string;
  selic: string;
  ipcaRealized: string;
  ipcaDeflation: string;
  ipcaExpected: string;
  usd: string;
  usdMove: string;
}

const COPOM_CUT = {
  inLine: [
    (v) => `Copom corta Selic em ${v.realized}, para ${v.selic}, em linha com o consenso`,
    (v) => `Copom reduz Selic em ${v.realized}, como esperado; taxa vai a ${v.selic}`,
  ],
  larger: [
    (v) => `Copom surpreende e corta Selic em ${v.realized}; mercado esperava ${v.expected}`,
    (v) => `Corte maior que o previsto: Selic cai ${v.realized}, para ${v.selic}`,
  ],
  smaller: [
    (v) => `Copom corta só ${v.realized} e frustra aposta de ${v.expected}; Selic vai a ${v.selic}`,
    (v) => `Corte menor que o esperado: Selic cai ${v.realized}, ante ${v.expected} previstos`,
  ],
} satisfies Record<string, Template[]>;

const COPOM_HIKE = {
  inLine: [
    (v) => `Copom eleva Selic em ${v.realized}, para ${v.selic}, como previsto`,
    (v) => `Selic sobe ${v.realized}, em linha com as apostas; taxa vai a ${v.selic}`,
  ],
  larger: [
    (v) => `Copom acelera e sobe Selic em ${v.realized}; mercado previa ${v.expected}`,
    (v) => `Alta maior que a esperada: Selic sobe ${v.realized}, para ${v.selic}`,
  ],
  smaller: [
    (v) => `Copom sobe Selic em só ${v.realized}, abaixo dos ${v.expected} esperados`,
    (v) => `Alta menor que a prevista: Selic sobe ${v.realized} e vai a ${v.selic}`,
  ],
} satisfies Record<string, Template[]>;

const IPCA_ABOVE: Template[] = [
  (v) => `IPCA sobe ${v.ipcaRealized} no mês, acima da projeção de ${v.ipcaExpected}`,
  (v) => `Inflação surpreende: IPCA avança ${v.ipcaRealized}, ante ${v.ipcaExpected} esperados`,
];

const IPCA_BELOW: Template[] = [
  (v) => `IPCA fica em ${v.ipcaRealized} no mês, abaixo da projeção de ${v.ipcaExpected}`,
  (v) => `Inflação desacelera: IPCA marca ${v.ipcaRealized}, ante ${v.ipcaExpected} esperados`,
];

const IPCA_DEFLATION: Template[] = [
  (v) => `IPCA registra deflação de ${v.ipcaDeflation} no mês; projeção era de ${v.ipcaExpected}`,
];

const USD_UP: Template[] = [
  (v) => `Dólar sobe ${v.usdMove} e fecha a ${v.usd} em dia de aversão a risco`,
  (v) => `Dólar avança ${v.usdMove}, a ${v.usd}, com piora da percepção fiscal`,
  (v) => `Dólar ganha ${v.usdMove} após dados fortes nos EUA e fecha a ${v.usd}`,
];

const USD_DOWN: Template[] = [
  (v) => `Dólar cai ${v.usdMove} e fecha a ${v.usd} com entrada de capital estrangeiro`,
  (v) => `Dólar recua ${v.usdMove}, a ${v.usd}, com apetite por risco no exterior`,
  (v) => `Dólar perde ${v.usdMove} após alívio nos juros americanos e fecha a ${v.usd}`,
];

function copomVariant(draw: EventDraw): 'inLine' | 'larger' | 'smaller' {
  if (draw.surprise === 0) return 'inLine';
  const sameDirection = Math.sign(draw.surprise) === Math.sign(draw.realized);
  return sameDirection ? 'larger' : 'smaller';
}

export function buildHeadline(rnd: RandomStream, draw: EventDraw, after: MarketState): string {
  const values: HeadlineValues = {
    realized: formatPp(draw.realized),
    expected: formatPp(draw.expected),
    selic: formatRate(after.selic),
    ipcaRealized: `${formatNumber(draw.realized * 100)}%`,
    ipcaDeflation: `${formatNumber(Math.abs(draw.realized) * 100)}%`,
    ipcaExpected: `${formatNumber(draw.expected * 100)}%`,
    usd: formatUsdBrl(draw.realized),
    usdMove: formatPercent(draw.surprise),
  };

  switch (draw.kind) {
    case 'selicCut':
      return rnd.pick(COPOM_CUT[copomVariant(draw)])(values);
    case 'selicHike':
      return rnd.pick(COPOM_HIKE[copomVariant(draw)])(values);
    case 'ipcaAbove':
      return rnd.pick(IPCA_ABOVE)(values);
    case 'ipcaBelow':
      return rnd.pick(draw.realized < 0 ? IPCA_DEFLATION : IPCA_BELOW)(values);
    case 'usdUp':
      return rnd.pick(USD_UP)(values);
    case 'usdDown':
      return rnd.pick(USD_DOWN)(values);
  }
}
