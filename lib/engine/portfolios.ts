import { ASSETS, ASSET_CLASS_IDS } from './config';
import type { Allocation, AssetClassId, PortfolioDefinition } from './types';

export function mapAllocation(fn: (id: AssetClassId) => number): Allocation {
  return {
    floating: fn('floating'),
    nominal: fn('nominal'),
    inflationLinked: fn('inflationLinked'),
    equityBr: fn('equityBr'),
    offshore: fn('offshore'),
  };
}

export function sumAllocation(allocation: Allocation): number {
  return ASSET_CLASS_IDS.reduce((sum, id) => sum + allocation[id], 0);
}

/** Cotas iniciais: com todos os preços em 1, cota = patrimônio × peso. */
export function initialUnits(definition: PortfolioDefinition): Allocation {
  return mapAllocation((id) => definition.initialValue * definition.weights[id]);
}

export function portfolioValue(units: Allocation, prices: Allocation): number {
  return ASSET_CLASS_IDS.reduce((sum, id) => sum + units[id] * prices[id], 0);
}

/** Pesos correntes. Mudam com o tempo porque a carteira não é rebalanceada. */
export function currentWeights(units: Allocation, prices: Allocation): Allocation {
  const total = portfolioValue(units, prices);
  return mapAllocation((id) => (total === 0 ? 0 : (units[id] * prices[id]) / total));
}

/**
 * Quanto a carteira perde (em %) se todas as taxas subirem 1 p.p. ao mesmo
 * tempo. Soma, por peso, a duration da renda fixa e a sensibilidade das ações.
 */
export function rateSensitivity(weights: Allocation): number {
  return ASSET_CLASS_IDS.reduce((sum, id) => {
    const asset = ASSETS[id];
    return sum + weights[id] * (asset.duration + asset.rateSensitivity);
  }, 0);
}

/** Quanto a carteira varia (em %) se o dólar subir 1%. */
export function fxSensitivity(weights: Allocation): number {
  return ASSET_CLASS_IDS.reduce((sum, id) => sum + weights[id] * ASSETS[id].fxSensitivity, 0);
}

/** Contribuição de cada classe para o retorno da carteira: peso × retorno. */
export function contributions(weights: Allocation, returns: Allocation): Allocation {
  return mapAllocation((id) => weights[id] * returns[id]);
}
