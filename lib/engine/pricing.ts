/**
 * Etapa 2 do modelo: os indicadores mexem nos preços.
 *
 *   Pós-fixado:  ΔP = 0                                  (só carrego)
 *   Prefixado:   ΔP = −duration × Δtaxa nominal
 *   IPCA+:       ΔP = −duration × Δjuro real + surpresa do IPCA
 *   Ações:       ΔP = −sensibilidade a juros × Δtaxa nominal + sensibilidade ao câmbio × Δdólar
 *   Exterior:    ΔP = Δdólar
 *
 * As regras são lidas dos parâmetros do ativo, não do id: mudar a duration
 * ou as sensibilidades no config muda o resultado sem tocar neste arquivo.
 */
import { SIMULATION } from './config';
import type { AssetParams, ImpactComponent, MarketShock, MarketState } from './types';

/** Rendimento de um dia útil com as taxas vigentes. */
export function dailyCarry(asset: AssetParams, market: MarketState): number {
  const n = SIMULATION.businessDaysPerYear;
  switch (asset.carry) {
    case 'cdi':
      return (1 + market.cdi) ** (1 / n) - 1;
    case 'nominal':
      return (1 + market.nominalRate) ** (1 / n) - 1;
    case 'real':
      return ((1 + market.realRate) * (1 + market.expectedInflation)) ** (1 / n) - 1;
    case 'none':
      return 0;
  }
}

export interface PriceImpact {
  totalReturn: number;
  components: ImpactComponent[];
}

/** Impacto de um choque no preço de uma classe, decomposto por fator. */
export function priceImpact(asset: AssetParams, shock: MarketShock): PriceImpact {
  const components: ImpactComponent[] = [];
  const add = (factor: ImpactComponent['factor'], change: number, sensitivity: number) => {
    components.push({ factor, change, sensitivity, contribution: sensitivity * change });
  };

  if (asset.durationRate !== null && asset.duration > 0) {
    if (asset.durationRate === 'nominal') add('nominalRate', shock.nominalRate, -asset.duration);
    else add('realRate', shock.realRate, -asset.duration);
  }
  if (asset.rateSensitivity !== 0) add('nominalRate', shock.nominalRate, -asset.rateSensitivity);
  if (asset.inflationIndexed && shock.indexation !== 0) add('indexation', shock.indexation, 1);
  if (asset.fxSensitivity !== 0) add('fx', shock.usdPct, asset.fxSensitivity);

  const totalReturn = components.reduce((sum, c) => sum + c.contribution, 0);
  return { totalReturn, components };
}
