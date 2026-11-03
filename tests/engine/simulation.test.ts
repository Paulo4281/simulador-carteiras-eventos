import { describe, expect, it } from 'vitest';
import { ASSETS, ASSET_CLASS_IDS, EVENT_KINDS, PORTFOLIOS, SIMULATION } from '../../lib/engine/config';
import {
  contributions,
  currentWeights,
  mapAllocation,
  portfolioValue,
  rateSensitivity,
  sumAllocation,
} from '../../lib/engine/portfolios';
import { dailyCarry, priceImpact } from '../../lib/engine/pricing';
import { createInitialState, step } from '../../lib/engine/simulation';
import type { SimState, StepOptions } from '../../lib/engine/types';
import { shock } from './helpers';

function run(seed: number, days: number, actions: (day: number) => StepOptions = () => ({})): SimState {
  let state = createInitialState(seed);
  for (let d = 1; d <= days; d++) state = step(state, actions(d));
  return state;
}

describe('estado inicial', () => {
  it.each(PORTFOLIOS)('$name: os pesos somam 100%', (definition) => {
    expect(sumAllocation(definition.weights)).toBeCloseTo(1, 12);
  });

  it('patrimônio e pesos iniciais conferem com o config', () => {
    const state = createInitialState(1);
    PORTFOLIOS.forEach((definition, i) => {
      const portfolio = state.portfolios[i]!;
      expect(portfolio.value).toBeCloseTo(definition.initialValue, 6);
      const weights = currentWeights(portfolio.units, state.prices);
      for (const id of ASSET_CLASS_IDS) expect(weights[id]).toBeCloseTo(definition.weights[id], 12);
    });
  });
});

describe('calendário', () => {
  it(`há um evento a cada ${SIMULATION.daysBetweenEvents} dias úteis`, () => {
    const state = run(7, 50);
    expect(state.events.map((e) => e.day)).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
  });

  it('evento manual acontece no dia seguinte e reinicia a contagem', () => {
    const state = run(7, 12, (day) => (day === 2 ? { forceEvent: 'random' } : {}));
    expect(state.events.map((e) => e.day)).toEqual([2, 7, 12]);
    expect(state.events[0]!.manual).toBe(true);
    expect(state.events[1]!.manual).toBe(false);
  });

  it.each(EVENT_KINDS)('evento manual respeita o tipo escolhido (%s)', (kind) => {
    const state = step(createInitialState(3), { forceEvent: kind });
    expect(state.events[0]!.kind).toBe(kind);
  });
});

describe('determinismo', () => {
  const actions = (day: number): StepOptions => (day % 17 === 3 ? { forceEvent: 'usdUp' } : {});

  it('mesma seed e mesmas ações geram exatamente o mesmo estado', () => {
    expect(run(4281, 300, actions)).toEqual(run(4281, 300, actions));
  });

  it('seeds diferentes geram caminhos diferentes', () => {
    const a = run(1, 100);
    const b = run(2, 100);
    expect(a.events.map((e) => e.headline)).not.toEqual(b.events.map((e) => e.headline));
  });

  it('step não altera o estado recebido', () => {
    const state = run(9, 20);
    const snapshot = structuredClone(state);
    step(state, { forceEvent: 'selicCut' });
    expect(state).toEqual(snapshot);
  });
});

describe('pós-fixado na simulação', () => {
  it.each(EVENT_KINDS)('no dia de um evento (%s), rende exatamente um dia de CDI', (kind) => {
    const before = run(11, 3);
    const after = step(before, { forceEvent: kind });
    const expected = 1 + dailyCarry(ASSETS.floating, before.market);
    expect(after.prices.floating / before.prices.floating).toBeCloseTo(expected, 15);
  });

  it('depois de um corte da Selic, passa a render menos por dia', () => {
    const before = run(11, 3);
    const afterCut = step(before, { forceEvent: 'selicCut' });
    const nextDay = step(afterCut);
    const carryBefore = dailyCarry(ASSETS.floating, before.market);
    const carryAfter = nextDay.prices.floating / afterCut.prices.floating - 1;
    expect(afterCut.market.cdi).toBeLessThan(before.market.cdi);
    expect(carryAfter).toBeLessThan(carryBefore);
    expect(carryAfter).toBeCloseTo(dailyCarry(ASSETS.floating, afterCut.market), 15);
  });
});

describe('carteiras', () => {
  it('o impacto do evento é a soma de peso × retorno de cada classe', () => {
    const state = run(21, 200);
    for (const event of state.events) {
      for (const impact of event.portfolioImpacts) {
        expect(impact.eventReturn).toBeCloseTo(sumAllocation(impact.contributions), 15);
      }
    }
  });

  it('o resultado do evento em reais bate com a variação do patrimônio, descontado o carrego', () => {
    const before = run(5, 4);
    const after = step(before, { forceEvent: 'usdUp' });
    const event = after.events.at(-1)!;
    const pricesWithCarry = mapAllocation((id) => before.prices[id] * (1 + dailyCarry(ASSETS[id], before.market)));
    before.portfolios.forEach((portfolio, i) => {
      const valueWithCarry = portfolioValue(portfolio.units, pricesWithCarry);
      expect(after.portfolios[i]!.value - valueWithCarry).toBeCloseTo(event.portfolioImpacts[i]!.eventPnl, 6);
    });
  });

  it('o mesmo choque de juros afeta mais a carteira com maior sensibilidade a juros', () => {
    const rise = 0.01;
    const s = shock({ nominalRate: rise, realRate: rise });
    const returns = mapAllocation((id) => priceImpact(ASSETS[id], s).totalReturn);
    const results = PORTFOLIOS.map((p) => ({
      sensitivity: rateSensitivity(p.weights),
      impact: sumAllocation(contributions(p.weights, returns)),
    }));
    for (const r of results) expect(r.impact).toBeCloseTo(-r.sensitivity * rise, 14);
    const bySensitivity = [...results].sort((a, b) => a.sensitivity - b.sensitivity);
    for (let i = 1; i < bySensitivity.length; i++) {
      expect(bySensitivity[i]!.impact).toBeLessThan(bySensitivity[i - 1]!.impact);
    }
  });

  it('carteira só com renda fixa: mais duration, mais perda com a mesma alta de juros', () => {
    const s = shock({ nominalRate: 0.005, realRate: 0.005 });
    const returns = mapAllocation((id) => priceImpact(ASSETS[id], s).totalReturn);
    const shortDuration = { floating: 0.6, nominal: 0.3, inflationLinked: 0.1, equityBr: 0, offshore: 0 };
    const longDuration = { floating: 0.2, nominal: 0.3, inflationLinked: 0.5, equityBr: 0, offshore: 0 };
    expect(rateSensitivity(longDuration)).toBeGreaterThan(rateSensitivity(shortDuration));
    expect(sumAllocation(contributions(longDuration, returns))).toBeLessThan(
      sumAllocation(contributions(shortDuration, returns)),
    );
  });
});

describe('simulação longa', () => {
  const state = run(2024, 3000);

  it('a Selic fica dentro dos limites', () => {
    const selics = state.events.map((e) => e.marketAfter.selic);
    expect(Math.min(...selics)).toBeGreaterThanOrEqual(SIMULATION.selicFloorForCuts - 0.01);
    expect(Math.max(...selics)).toBeLessThanOrEqual(SIMULATION.selicCeilingForHikes + 0.01);
  });

  it('o CDI acompanha a Selic', () => {
    for (const e of state.events) {
      expect(e.marketAfter.cdi).toBeCloseTo(e.marketAfter.selic - SIMULATION.cdiSpread, 12);
    }
  });

  it('preços e patrimônios continuam positivos e finitos', () => {
    for (const id of ASSET_CLASS_IDS) {
      expect(state.prices[id]).toBeGreaterThan(0);
      expect(Number.isFinite(state.prices[id])).toBe(true);
    }
    for (const p of state.portfolios) expect(p.value).toBeGreaterThan(0);
  });
});
