/**
 * Etapa 1 do modelo: o evento mexe nos indicadores.
 *
 * Só a surpresa (realizado − esperado) move a curva de juros e o câmbio. O
 * que o mercado já esperava estava no preço. A exceção é a própria Selic:
 * a decisão realizada muda o CDI, com ou sem surpresa.
 */
import { EVENT_RANGES, FAMILY_OF, SIMULATION, TRANSMISSION } from './config';
import { roundTo, type RandomStream } from './rng';
import type { EventDraw, EventKind, MarketShock, MarketState } from './types';

/** Sorteia o tipo de evento: Copom, IPCA e câmbio têm a mesma chance. */
export function chooseEventKind(rnd: RandomStream, market: MarketState): EventKind {
  const family = rnd.pick(['copom', 'ipca', 'fx'] as const);
  if (family === 'ipca') return rnd.next() < 0.5 ? 'ipcaAbove' : 'ipcaBelow';
  if (family === 'fx') return rnd.next() < 0.5 ? 'usdUp' : 'usdDown';
  return rnd.next() < hikeProbability(market) ? 'selicHike' : 'selicCut';
}

/** Cortes param no piso de Selic e altas param no teto (ver config). */
export function isEventAvailable(kind: EventKind, market: MarketState): boolean {
  if (kind === 'selicCut') return market.selic > SIMULATION.selicFloorForCuts;
  if (kind === 'selicHike') return market.selic < SIMULATION.selicCeilingForHikes;
  return true;
}

/**
 * Probabilidade de a próxima decisão do Copom ser uma alta. Segue o que a
 * curva pré precifica e respeita os limites de Selic do config.
 */
export function hikeProbability(market: MarketState): number {
  if (!isEventAvailable('selicCut', market)) return 1;
  if (!isEventAvailable('selicHike', market)) return 0;
  const c = EVENT_RANGES.copom;
  const gap = market.nominalRate - market.selic - c.termPremium;
  const p = 0.5 + c.directionSlope * gap;
  return Math.min(c.maxHikeProbability, Math.max(c.minHikeProbability, p));
}

/** Inflação mensal equivalente a uma taxa anual. */
export function monthlyFromAnnual(annual: number): number {
  return (1 + annual) ** (1 / 12) - 1;
}

/** Sorteia o esperado e o realizado de um evento do tipo informado. */
export function drawEvent(rnd: RandomStream, market: MarketState, kind: EventKind): EventDraw {
  switch (FAMILY_OF[kind]) {
    case 'copom': {
      const c = EVENT_RANGES.copom;
      const direction = kind === 'selicCut' ? -1 : 1;
      const expected = direction * rnd.pick(c.expectedMoves);
      const surprise = rnd.weighted(c.surprises, c.surpriseWeights);
      const realized = roundTo(expected + surprise, 10);
      return { kind, expected, realized, surprise };
    }
    case 'ipca': {
      const c = EVENT_RANGES.ipca;
      const direction = kind === 'ipcaAbove' ? 1 : -1;
      const base = roundTo(monthlyFromAnnual(market.expectedInflation), 4);
      const expected = roundTo(base + rnd.steps(-c.expectedNoise, c.expectedNoise, c.step), 4);
      const surprise = direction * rnd.steps(c.surpriseMin, c.surpriseMax, c.step);
      const realized = roundTo(expected + surprise, 4);
      return { kind, expected, realized, surprise: roundTo(realized - expected, 10) };
    }
    case 'fx': {
      const c = EVENT_RANGES.fx;
      const direction = kind === 'usdUp' ? 1 : -1;
      const move = direction * rnd.steps(c.moveMin, c.moveMax, c.step);
      const expected = market.usdBrl;
      return { kind, expected, realized: expected * (1 + move), surprise: move };
    }
  }
}

/** Converte a surpresa em variação de cada indicador (tabela de transmissão). */
export function shockFromEvent(draw: EventDraw): MarketShock {
  const s = draw.surprise;
  switch (FAMILY_OF[draw.kind]) {
    case 'copom': {
      const t = TRANSMISSION.copom;
      return {
        selic: draw.realized,
        nominalRate: t.nominalRate * s,
        realRate: t.realRate * s,
        expectedInflation: t.expectedInflation * s,
        usdPct: t.usdPct * s,
        indexation: 0,
      };
    }
    case 'ipca': {
      const t = TRANSMISSION.ipca;
      return {
        selic: 0,
        nominalRate: t.nominalRate * s,
        realRate: t.realRate * s,
        expectedInflation: t.expectedInflation * s,
        usdPct: 0,
        indexation: t.indexation * s,
      };
    }
    case 'fx': {
      const t = TRANSMISSION.fx;
      return {
        selic: 0,
        nominalRate: t.nominalRate * s,
        realRate: t.realRate * s,
        expectedInflation: t.expectedInflation * s,
        usdPct: s,
        indexation: 0,
      };
    }
  }
}

/** Aplica o choque aos indicadores. O Ibovespa é atualizado pela simulação. */
export function applyShock(market: MarketState, shock: MarketShock): MarketState {
  const selic = roundTo(market.selic + shock.selic, 10);
  return {
    ...market,
    selic,
    cdi: roundTo(selic - SIMULATION.cdiSpread, 10),
    nominalRate: market.nominalRate + shock.nominalRate,
    realRate: market.realRate + shock.realRate,
    expectedInflation: market.expectedInflation + shock.expectedInflation,
    usdBrl: market.usdBrl * (1 + shock.usdPct),
  };
}
