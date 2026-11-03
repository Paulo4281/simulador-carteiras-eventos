import { describe, expect, it } from 'vitest';
import { ASSETS, ASSET_CLASS_IDS } from '../../lib/engine/config';
import { dailyCarry, priceImpact } from '../../lib/engine/pricing';
import { initialMarket } from '../../lib/engine/simulation';
import { shock } from './helpers';

describe('prefixado', () => {
  const asset = ASSETS.nominal;

  it('valoriza quando a taxa nominal cai', () => {
    expect(priceImpact(asset, shock({ nominalRate: -0.005 })).totalReturn).toBeGreaterThan(0);
  });

  it('desvaloriza quando a taxa nominal sobe', () => {
    expect(priceImpact(asset, shock({ nominalRate: 0.005 })).totalReturn).toBeLessThan(0);
  });

  it('varia −duration × Δtaxa nominal', () => {
    const delta = -0.005;
    expect(priceImpact(asset, shock({ nominalRate: delta })).totalReturn).toBeCloseTo(-asset.duration * delta, 14);
  });

  it('quanto maior a duration, maior o ganho com a mesma queda de taxa', () => {
    const fall = shock({ nominalRate: -0.005 });
    const short = priceImpact({ ...asset, duration: 1 }, fall).totalReturn;
    const long = priceImpact({ ...asset, duration: 5 }, fall).totalReturn;
    expect(long).toBeGreaterThan(short);
    expect(long / short).toBeCloseTo(5, 12);
  });

  it('não reage ao juro real nem ao dólar', () => {
    expect(priceImpact(asset, shock({ realRate: 0.01, usdPct: 0.05 })).totalReturn).toBe(0);
  });
});

describe('IPCA+', () => {
  const asset = ASSETS.inflationLinked;

  it('valoriza quando o juro real cai', () => {
    expect(priceImpact(asset, shock({ realRate: -0.005 })).totalReturn).toBeGreaterThan(0);
  });

  it('varia −duration × Δjuro real', () => {
    const delta = 0.001;
    expect(priceImpact(asset, shock({ realRate: delta })).totalReturn).toBeCloseTo(-asset.duration * delta, 14);
  });

  it('com a mesma queda de taxa, valoriza mais que o prefixado, porque a duration é maior', () => {
    expect(asset.duration).toBeGreaterThan(ASSETS.nominal.duration);
    const pre = priceImpact(ASSETS.nominal, shock({ nominalRate: -0.005 })).totalReturn;
    const real = priceImpact(asset, shock({ realRate: -0.005 })).totalReturn;
    expect(real).toBeGreaterThan(pre);
  });

  it('é corrigido pela surpresa do IPCA do mês', () => {
    expect(priceImpact(asset, shock({ indexation: 0.0015 })).totalReturn).toBeCloseTo(0.0015, 14);
  });

  it('não reage à taxa nominal nem ao dólar', () => {
    expect(priceImpact(asset, shock({ nominalRate: 0.01, usdPct: 0.05 })).totalReturn).toBe(0);
  });
});

describe('pós-fixado', () => {
  const asset = ASSETS.floating;

  it('não sofre marcação a mercado em nenhum choque', () => {
    const shocks = [
      shock({ nominalRate: 0.01 }),
      shock({ nominalRate: -0.01 }),
      shock({ realRate: 0.01 }),
      shock({ usdPct: 0.05 }),
      shock({ indexation: 0.003 }),
      shock({ selic: -0.0075, nominalRate: -0.01, realRate: -0.01, usdPct: 0.04, indexation: -0.002 }),
    ];
    for (const s of shocks) {
      const impact = priceImpact(asset, s);
      expect(impact.totalReturn).toBe(0);
      expect(impact.components).toHaveLength(0);
    }
  });

  it('rende (1 + CDI)^(1/252) − 1 por dia útil', () => {
    const market = initialMarket();
    expect(dailyCarry(asset, market)).toBeCloseTo((1 + market.cdi) ** (1 / 252) - 1, 15);
  });

  it('rende menos por dia quando o CDI cai', () => {
    const market = initialMarket();
    const lower = { ...market, cdi: market.cdi - 0.005 };
    expect(dailyCarry(asset, lower)).toBeLessThan(dailyCarry(asset, market));
  });
});

describe('ações Brasil', () => {
  const asset = ASSETS.equityBr;

  it('sobem quando os juros caem', () => {
    expect(priceImpact(asset, shock({ nominalRate: -0.005 })).totalReturn).toBeGreaterThan(0);
  });

  it('caem quando os juros sobem', () => {
    expect(priceImpact(asset, shock({ nominalRate: 0.005 })).totalReturn).toBeLessThan(0);
  });

  it('variam −sensibilidade a juros × Δtaxa + sensibilidade ao câmbio × Δdólar', () => {
    const s = shock({ nominalRate: 0.00175, usdPct: -0.005 });
    const expected = -asset.rateSensitivity * 0.00175 + asset.fxSensitivity * -0.005;
    expect(priceImpact(asset, s).totalReturn).toBeCloseTo(expected, 14);
  });
});

describe('exterior', () => {
  const asset = ASSETS.offshore;

  it.each([-0.03, 0.012, 0.04])('varia exatamente o mesmo que o dólar (%s)', (move) => {
    expect(priceImpact(asset, shock({ usdPct: move })).totalReturn).toBeCloseTo(move, 15);
  });

  it('não reage aos juros', () => {
    expect(priceImpact(asset, shock({ nominalRate: 0.01, realRate: 0.01 })).totalReturn).toBe(0);
  });
});

describe('todas as classes', () => {
  const combined = shock({ nominalRate: 0.0021, realRate: -0.0013, usdPct: 0.027, indexation: 0.0011 });

  it.each(ASSET_CLASS_IDS)('%s: o retorno é a soma das contribuições de cada fator', (id) => {
    const impact = priceImpact(ASSETS[id], combined);
    const sum = impact.components.reduce((acc, c) => acc + c.contribution, 0);
    expect(impact.totalReturn).toBeCloseTo(sum, 15);
    for (const c of impact.components) expect(c.contribution).toBeCloseTo(c.change * c.sensitivity, 15);
  });

  it.each(ASSET_CLASS_IDS)('%s: choques opostos geram impactos opostos', (id) => {
    const opposite = shock({ nominalRate: -0.0021, realRate: 0.0013, usdPct: -0.027, indexation: -0.0011 });
    const up = priceImpact(ASSETS[id], combined).totalReturn;
    const down = priceImpact(ASSETS[id], opposite).totalReturn;
    expect(up + down).toBeCloseTo(0, 15);
  });
});
