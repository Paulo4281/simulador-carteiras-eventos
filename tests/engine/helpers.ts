import { ASSETS } from '../../lib/engine/config';
import { shockFromEvent } from '../../lib/engine/events';
import { mapAllocation } from '../../lib/engine/portfolios';
import { priceImpact } from '../../lib/engine/pricing';
import type { Allocation, EventDraw, MarketShock } from '../../lib/engine/types';

export const NO_SHOCK: MarketShock = {
  selic: 0,
  nominalRate: 0,
  realRate: 0,
  expectedInflation: 0,
  usdPct: 0,
  indexation: 0,
};

export function shock(partial: Partial<MarketShock>): MarketShock {
  return { ...NO_SHOCK, ...partial };
}

/** Decisão do Copom com esperado e realizado (variação da Selic, decimal). */
export function copom(expected: number, realized: number): EventDraw {
  return {
    kind: realized < 0 ? 'selicCut' : 'selicHike',
    expected,
    realized,
    surprise: realized - expected,
  };
}

export function ipca(expected: number, realized: number): EventDraw {
  return {
    kind: realized > expected ? 'ipcaAbove' : 'ipcaBelow',
    expected,
    realized,
    surprise: realized - expected,
  };
}

export function usd(spot: number, move: number): EventDraw {
  return { kind: move > 0 ? 'usdUp' : 'usdDown', expected: spot, realized: spot * (1 + move), surprise: move };
}

/** Retorno de cada classe causado por um evento. */
export function classReturns(draw: EventDraw): Allocation {
  const s = shockFromEvent(draw);
  return mapAllocation((id) => priceImpact(ASSETS[id], s).totalReturn);
}
