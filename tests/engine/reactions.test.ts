/**
 * Auditoria das reações, de ponta a ponta.
 *
 * Roda o fluxo completo (step) e confere, para cada variante de evento, a
 * direção esperada pelo mercado em indicadores, classes e carteiras, além da
 * manchete e da leitura do evento. A matriz abaixo foi escrita a partir da
 * lógica de mercado, não a partir da saída do código.
 */
import { describe, expect, it } from 'vitest';
import { formatPercent, formatPp } from '../../lib/format';
import { ASSETS, ASSET_CLASS_IDS, FAMILY_OF } from '../../lib/engine/config';
import { contributions, currentWeights, mapAllocation, sumAllocation } from '../../lib/engine/portfolios';
import { dailyCarry } from '../../lib/engine/pricing';
import { createInitialState, step } from '../../lib/engine/simulation';
import type {
  AssetClassId,
  EventKind,
  MarketEvent,
  PortfolioId,
  SimState,
} from '../../lib/engine/types';

type Sign = -1 | 0 | 1;
const EPS = 1e-12;
const sign = (x: number): Sign => (Math.abs(x) < EPS ? 0 : x > 0 ? 1 : -1);

interface Scenario {
  name: string;
  kind: EventKind;
  /** Sinal da surpresa: −1, 0 ou +1. */
  surprise: Sign;
  market: { selic: Sign; nominalRate: Sign; realRate: Sign; expectedInflation: Sign; usd: Sign };
  /** Classes sem regra de sinal robusta ficam de fora e são checadas por relação. */
  classes: Partial<Record<AssetClassId, Sign>>;
  /** Sinal do resultado do evento em cada carteira (com os pesos iniciais). */
  portfolios: Record<PortfolioId, Sign>;
  /** Ordem do resultado do evento entre as carteiras, do menor para o maior. */
  order?: PortfolioId[];
  headline: RegExp;
  summary: RegExp;
}

const ALL_ZERO = { floating: 0, nominal: 0, inflationLinked: 0, equityBr: 0, offshore: 0 } as const;
const NONE = { conservative: 0, moderate: 0, aggressive: 0 } as const;
const ALL_UP = { conservative: 1, moderate: 1, aggressive: 1 } as const;
const ALL_DOWN = { conservative: -1, moderate: -1, aggressive: -1 } as const;
const RISK_UP = { floating: 0, nominal: 1, inflationLinked: 1, equityBr: 1, offshore: 1 } as const;
const RISK_DOWN = { floating: 0, nominal: -1, inflationLinked: -1, equityBr: -1, offshore: -1 } as const;

const SCENARIOS: Scenario[] = [
  {
    name: 'corte igual ao esperado',
    kind: 'selicCut',
    surprise: 0,
    market: { selic: -1, nominalRate: 0, realRate: 0, expectedInflation: 0, usd: 0 },
    classes: ALL_ZERO,
    portfolios: NONE,
    headline: /em linha|como esperado/,
    summary: /já estava no preço/,
  },
  {
    name: 'corte maior que o esperado',
    kind: 'selicCut',
    surprise: -1,
    market: { selic: -1, nominalRate: -1, realRate: -1, expectedInflation: 1, usd: 1 },
    classes: RISK_UP,
    portfolios: ALL_UP,
    order: ['conservative', 'moderate', 'aggressive'],
    headline: /surpreende|maior que o previsto/,
    summary: /mais que os .* esperados.*cair além/,
  },
  {
    name: 'corte menor que o esperado',
    kind: 'selicCut',
    surprise: 1,
    market: { selic: -1, nominalRate: 1, realRate: 1, expectedInflation: -1, usd: -1 },
    classes: RISK_DOWN,
    portfolios: ALL_DOWN,
    order: ['aggressive', 'moderate', 'conservative'],
    headline: /só|menor que o esperado/,
    summary: /menos que os .* esperados.*curva sobe mesmo com a Selic caindo/,
  },
  {
    name: 'alta igual à esperada',
    kind: 'selicHike',
    surprise: 0,
    market: { selic: 1, nominalRate: 0, realRate: 0, expectedInflation: 0, usd: 0 },
    classes: ALL_ZERO,
    portfolios: NONE,
    headline: /como previsto|em linha/,
    summary: /já estava no preço/,
  },
  {
    name: 'alta maior que a esperada',
    kind: 'selicHike',
    surprise: 1,
    market: { selic: 1, nominalRate: 1, realRate: 1, expectedInflation: -1, usd: -1 },
    classes: RISK_DOWN,
    portfolios: ALL_DOWN,
    order: ['aggressive', 'moderate', 'conservative'],
    headline: /acelera|maior que a esperada/,
    summary: /mais que os .* esperados.*para cima/,
  },
  {
    name: 'alta menor que a esperada',
    kind: 'selicHike',
    surprise: -1,
    market: { selic: 1, nominalRate: -1, realRate: -1, expectedInflation: 1, usd: 1 },
    classes: RISK_UP,
    portfolios: ALL_UP,
    order: ['conservative', 'moderate', 'aggressive'],
    headline: /só|menor que a prevista/,
    summary: /menos que os .* esperados.*curva cai mesmo com a Selic subindo/,
  },
  {
    name: 'IPCA acima do esperado',
    kind: 'ipcaAbove',
    surprise: 1,
    market: { selic: 0, nominalRate: 1, realRate: 1, expectedInflation: 1, usd: 0 },
    classes: { floating: 0, nominal: -1, equityBr: -1, offshore: 0 },
    portfolios: ALL_DOWN,
    order: ['aggressive', 'moderate', 'conservative'],
    headline: /acima|surpreende/,
    summary: /acima dos .* esperados.*inflação esperada sobe/,
  },
  {
    name: 'IPCA abaixo do esperado',
    kind: 'ipcaBelow',
    surprise: -1,
    market: { selic: 0, nominalRate: -1, realRate: -1, expectedInflation: -1, usd: 0 },
    classes: { floating: 0, nominal: 1, equityBr: 1, offshore: 0 },
    portfolios: ALL_UP,
    order: ['conservative', 'moderate', 'aggressive'],
    headline: /abaixo|desacelera|deflação/,
    summary: /abaixo dos .* esperados.*inflação esperada cai/,
  },
  {
    name: 'alta do dólar',
    kind: 'usdUp',
    surprise: 1,
    market: { selic: 0, nominalRate: 1, realRate: 1, expectedInflation: 1, usd: 1 },
    classes: { floating: 0, nominal: -1, inflationLinked: -1, equityBr: -1, offshore: 1 },
    portfolios: ALL_DOWN,
    // Quem tem mais exterior perde menos: o dólar protege a carteira.
    order: ['conservative', 'moderate', 'aggressive'],
    headline: /Dólar (sobe|avança|ganha)/,
    summary: /dólar subiu.*curva de juros sobe/,
  },
  {
    name: 'queda do dólar',
    kind: 'usdDown',
    surprise: -1,
    market: { selic: 0, nominalRate: -1, realRate: -1, expectedInflation: -1, usd: -1 },
    classes: { floating: 0, nominal: 1, inflationLinked: 1, equityBr: 1, offshore: -1 },
    portfolios: ALL_UP,
    order: ['aggressive', 'moderate', 'conservative'],
    headline: /Dólar (cai|recua|perde)/,
    summary: /dólar caiu.*curva de juros cai/,
  },
];

function matches(scenario: Scenario, event: MarketEvent): boolean {
  return event.kind === scenario.kind && sign(event.surprise) === scenario.surprise;
}

/** Primeiro evento da variante, disparado no dia 1 a partir do estado inicial. */
function canonicalEvent(scenario: Scenario): { before: SimState; after: SimState; event: MarketEvent } {
  for (let seed = 1; seed < 2000; seed++) {
    const before = createInitialState(seed);
    const after = step(before, { forceEvent: scenario.kind });
    const event = after.events[0]!;
    if (matches(scenario, event)) return { before, after, event };
  }
  throw new Error(`Nenhuma seed produziu: ${scenario.name}`);
}

function classReturn(event: MarketEvent, id: AssetClassId): number {
  return event.classImpacts.find((c) => c.asset === id)!.totalReturn;
}

function portfolioReturn(event: MarketEvent, id: PortfolioId): number {
  return event.portfolioImpacts.find((p) => p.portfolio === id)!.eventReturn;
}

/** Regras de direção que valem para qualquer evento da variante, em qualquer momento da simulação. */
function checkDirections(scenario: Scenario, event: MarketEvent) {
  const before = event.marketBefore;
  const after = event.marketAfter;
  expect(sign(after.selic - before.selic), 'Selic').toBe(scenario.market.selic);
  expect(sign(event.shock.nominalRate), 'taxa pré').toBe(scenario.market.nominalRate);
  expect(sign(event.shock.realRate), 'juro real').toBe(scenario.market.realRate);
  expect(sign(event.shock.expectedInflation), 'IPCA esperado').toBe(scenario.market.expectedInflation);
  expect(sign(after.usdBrl - before.usdBrl), 'dólar').toBe(scenario.market.usd);

  for (const [id, expected] of Object.entries(scenario.classes) as [AssetClassId, Sign][]) {
    expect(sign(classReturn(event, id)), id).toBe(expected);
  }

  // O pós-fixado nunca é remarcado; o CDI acompanha a Selic.
  expect(classReturn(event, 'floating')).toBe(0);
  expect(sign(after.cdi - before.cdi)).toBe(scenario.market.selic);

  // Ibovespa simulado anda junto com a classe Ações Brasil.
  expect(after.ibovespa / before.ibovespa - 1).toBeCloseTo(classReturn(event, 'equityBr'), 12);

  // IPCA: o IPCA+ fica sempre melhor que o prefixado na direção da surpresa.
  if (scenario.kind === 'ipcaAbove') {
    expect(classReturn(event, 'inflationLinked')).toBeGreaterThan(classReturn(event, 'nominal'));
  }
  if (scenario.kind === 'ipcaBelow') {
    expect(classReturn(event, 'nominal')).toBeGreaterThan(classReturn(event, 'inflationLinked'));
  }
  // Juros: com a mesma surpresa, o IPCA+ (duration maior) se move mais que o prefixado no Copom.
  if (FAMILY_OF[scenario.kind] === 'copom' && scenario.surprise !== 0) {
    expect(Math.abs(classReturn(event, 'inflationLinked'))).toBeGreaterThan(
      Math.abs(classReturn(event, 'nominal')),
    );
  }

  // Textos coerentes com os números.
  expect(event.headline).toMatch(scenario.headline);
  expect(event.summary).toMatch(scenario.summary);
  for (const impact of event.classImpacts) {
    for (const c of impact.components) {
      if (sign(c.change) === 0) continue;
      const verb = c.change > 0 ? 'subiu' : 'caiu';
      const amount = c.factor === 'fx' ? formatPercent(c.change) : formatPp(c.change);
      if (c.factor === 'indexation') {
        expect(impact.explanation).toContain(`${amount} ${c.change > 0 ? 'acima' : 'abaixo'} do esperado`);
      } else {
        expect(impact.explanation).toContain(`${verb} ${amount}`);
      }
    }
  }
}

describe.each(SCENARIOS)('$name', (scenario) => {
  const { before, after, event } = canonicalEvent(scenario);

  it('move indicadores e classes na direção correta, com textos coerentes', () => {
    checkDirections(scenario, event);
  });

  it('move cada carteira na direção correta', () => {
    for (const [id, expected] of Object.entries(scenario.portfolios) as [PortfolioId, Sign][]) {
      expect(sign(portfolioReturn(event, id)), id).toBe(expected);
    }
  });

  if (scenario.order) {
    it(`ordena as carteiras: ${scenario.order.join(' < ')}`, () => {
      const values = scenario.order!.map((id) => portfolioReturn(event, id));
      for (let i = 1; i < values.length; i++) expect(values[i]).toBeGreaterThan(values[i - 1]!);
    });
  }

  it('resultado de cada carteira = Σ peso antes do evento × retorno da classe, e bate com o patrimônio', () => {
    // O evento acontece depois do carrego do dia: os pesos são os do momento do evento.
    const pricesAtEvent = mapAllocation((id) => before.prices[id] * (1 + dailyCarry(ASSETS[id], before.market)));
    before.portfolios.forEach((portfolio, i) => {
      const impact = event.portfolioImpacts[i]!;
      const weights = currentWeights(portfolio.units, pricesAtEvent);
      const returns = Object.fromEntries(ASSET_CLASS_IDS.map((id) => [id, classReturn(event, id)]));
      const expected = sumAllocation(contributions(weights, returns as Record<AssetClassId, number>));
      expect(impact.eventReturn).toBeCloseTo(expected, 12);
      for (const id of ASSET_CLASS_IDS) {
        expect(sign(impact.contributions[id])).toBe(weights[id] > 0 ? sign(classReturn(event, id)) : 0);
      }
      // Valor depois = valor antes × (1 + carrego do dia) × (1 + evento), classe a classe.
      const carryOnly = step(before).portfolios[i]!.value;
      expect(after.portfolios[i]!.value - carryOnly).toBeCloseTo(impact.eventPnl, 4);
    });
  });
});

describe('varredura longa: as regras valem em qualquer ponto da simulação', () => {
  const seen = new Map<string, number>();
  const states = [11, 22, 33, 44, 55].map((seed) => {
    let s = createInitialState(seed);
    for (let d = 0; d < 2500; d++) s = step(s);
    return s;
  });

  it('todas as variantes aparecem e respeitam a matriz de direções', () => {
    for (const state of states) {
      for (const event of state.events) {
        const scenario = SCENARIOS.find((s) => matches(s, event));
        expect(scenario, `${event.kind} com surpresa ${event.surprise}`).toBeDefined();
        checkDirections(scenario!, event);
        seen.set(scenario!.name, (seen.get(scenario!.name) ?? 0) + 1);
      }
    }
    expect([...seen.keys()].sort()).toEqual(SCENARIOS.map((s) => s.name).sort());
  });

  it('a Conservadora, sem dólar, sempre cai quando os juros sobem e sobe quando caem', () => {
    for (const state of states) {
      for (const event of state.events) {
        const r = portfolioReturn(event, 'conservative');
        if (FAMILY_OF[event.kind] === 'fx') continue;
        expect(sign(r)).toBe(sign(-event.shock.nominalRate));
      }
    }
  });
});
