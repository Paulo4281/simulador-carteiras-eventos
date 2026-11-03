import { describe, expect, it } from 'vitest';
import { formatReturn } from '../../lib/format';
import { EVENT_RANGES, PORTFOLIOS, SIMULATION } from '../../lib/engine/config';
import { chooseEventKind, drawEvent, hikeProbability, shockFromEvent } from '../../lib/engine/events';
import { contributions, rateSensitivity, sumAllocation } from '../../lib/engine/portfolios';
import { RandomStream } from '../../lib/engine/rng';
import { initialMarket } from '../../lib/engine/simulation';
import { classReturns, copom, ipca, usd } from './helpers';

const market = initialMarket();

describe('Copom: o impacto vem da surpresa, não do valor bruto', () => {
  it('corte igual ao esperado não move a curva nem o câmbio', () => {
    const s = shockFromEvent(copom(-0.005, -0.005));
    expect(s.selic).toBeCloseTo(-0.005, 15);
    expect(s.nominalRate).toBeCloseTo(0, 15);
    expect(s.realRate).toBeCloseTo(0, 15);
    expect(s.expectedInflation).toBeCloseTo(0, 15);
    expect(s.usdPct).toBeCloseTo(0, 15);
  });

  it('corte igual ao esperado não remarca nenhuma classe: só o CDI muda', () => {
    const r = classReturns(copom(-0.005, -0.005));
    for (const value of Object.values(r)) expect(value).toBeCloseTo(0, 15);
  });

  it('corte de 0,50 p.p. quando se esperava 0,75 p.p. é surpresa de alta: prefixado, IPCA+ e ações caem', () => {
    const draw = copom(-0.0075, -0.005);
    expect(draw.surprise).toBeCloseTo(0.0025, 15);
    expect(shockFromEvent(draw).selic).toBeLessThan(0);
    const r = classReturns(draw);
    expect(r.nominal).toBeLessThan(0);
    expect(r.inflationLinked).toBeLessThan(0);
    expect(r.equityBr).toBeLessThan(0);
  });

  it('corte maior que o esperado: prefixado, IPCA+ e ações sobem', () => {
    const r = classReturns(copom(-0.005, -0.0075));
    expect(r.nominal).toBeGreaterThan(0);
    expect(r.inflationLinked).toBeGreaterThan(0);
    expect(r.equityBr).toBeGreaterThan(0);
  });

  it('o mesmo corte de 0,50 p.p. tem efeito oposto conforme a expectativa', () => {
    const lessThanExpected = classReturns(copom(-0.0075, -0.005));
    const moreThanExpected = classReturns(copom(-0.0025, -0.005));
    expect(Math.sign(lessThanExpected.nominal)).toBe(-Math.sign(moreThanExpected.nominal));
  });

  it('alta menor que a esperada é surpresa de queda: prefixado sobe mesmo com a Selic subindo', () => {
    const draw = copom(0.0075, 0.005);
    expect(shockFromEvent(draw).selic).toBeGreaterThan(0);
    expect(classReturns(draw).nominal).toBeGreaterThan(0);
  });

  it('surpresa de alta nos juros derruba o dólar (diferencial de juros)', () => {
    expect(shockFromEvent(copom(-0.0075, -0.005)).usdPct).toBeLessThan(0);
  });

  it('surpresas simétricas geram choques simétricos', () => {
    const hawkish = shockFromEvent(copom(-0.005, -0.0025));
    const dovish = shockFromEvent(copom(-0.005, -0.0075));
    expect(hawkish.nominalRate + dovish.nominalRate).toBeCloseTo(0, 15);
    expect(hawkish.realRate + dovish.realRate).toBeCloseTo(0, 15);
    expect(hawkish.usdPct + dovish.usdPct).toBeCloseTo(0, 15);
  });
});

describe('IPCA', () => {
  it('acima do esperado: IPCA+ perde menos que o prefixado, porque é corrigido pela inflação', () => {
    const r = classReturns(ipca(0.003, 0.0045));
    expect(r.nominal).toBeLessThan(0);
    expect(r.inflationLinked).toBeGreaterThan(r.nominal);
  });

  it('acima do esperado: sobem a inflação esperada e as taxas', () => {
    const s = shockFromEvent(ipca(0.003, 0.0045));
    expect(s.expectedInflation).toBeGreaterThan(0);
    expect(s.nominalRate).toBeGreaterThan(0);
    expect(s.realRate).toBeGreaterThan(0);
    expect(s.indexation).toBeCloseTo(0.0015, 15);
  });

  it('abaixo do esperado: prefixado ganha mais que o IPCA+', () => {
    const r = classReturns(ipca(0.003, 0.0015));
    expect(r.nominal).toBeGreaterThan(0);
    expect(r.nominal).toBeGreaterThan(r.inflationLinked);
  });

  it('não muda a Selic nem remarca o pós-fixado', () => {
    const draw = ipca(0.003, 0.0045);
    expect(shockFromEvent(draw).selic).toBe(0);
    expect(classReturns(draw).floating).toBe(0);
  });
});

describe('câmbio', () => {
  it('alta do dólar: o exterior sobe exatamente a variação do dólar', () => {
    expect(classReturns(usd(5.2, 0.03)).offshore).toBeCloseTo(0.03, 15);
  });

  it('alta do dólar: ações, prefixado e IPCA+ caem', () => {
    const r = classReturns(usd(5.2, 0.03));
    expect(r.equityBr).toBeLessThan(0);
    expect(r.nominal).toBeLessThan(0);
    expect(r.inflationLinked).toBeLessThan(0);
  });

  it('queda do dólar tem efeitos opostos aos da alta', () => {
    const up = classReturns(usd(5.2, 0.03));
    const down = classReturns(usd(5.2, -0.03));
    expect(up.equityBr + down.equityBr).toBeCloseTo(0, 15);
    expect(up.offshore + down.offshore).toBeCloseTo(0, 15);
  });
});

describe('sorteio dos eventos', () => {
  const rnd = new RandomStream(12345);

  it('corte é sempre corte e alta é sempre alta, entre 0,25 e 1,00 p.p.', () => {
    for (let i = 0; i < 2000; i++) {
      const cut = drawEvent(rnd, market, 'selicCut');
      expect(cut.realized).toBeLessThanOrEqual(-0.0025);
      expect(cut.realized).toBeGreaterThanOrEqual(-0.01);
      expect(cut.surprise).toBeCloseTo(cut.realized - cut.expected, 12);
      const hike = drawEvent(rnd, market, 'selicHike');
      expect(hike.realized).toBeGreaterThanOrEqual(0.0025);
      expect(hike.realized).toBeLessThanOrEqual(0.01);
    }
  });

  it('IPCA acima tem surpresa positiva e IPCA abaixo, negativa', () => {
    for (let i = 0; i < 500; i++) {
      const above = drawEvent(rnd, market, 'ipcaAbove');
      const below = drawEvent(rnd, market, 'ipcaBelow');
      expect(above.surprise).toBeGreaterThanOrEqual(EVENT_RANGES.ipca.surpriseMin - 1e-12);
      expect(below.surprise).toBeLessThanOrEqual(-EVENT_RANGES.ipca.surpriseMin + 1e-12);
    }
  });

  it('no câmbio, o esperado é a cotação anterior e o realizado bate com a surpresa', () => {
    const draw = drawEvent(rnd, market, 'usdUp');
    expect(draw.expected).toBe(market.usdBrl);
    expect(draw.realized).toBeCloseTo(market.usdBrl * (1 + draw.surprise), 12);
    expect(draw.surprise).toBeGreaterThanOrEqual(EVENT_RANGES.fx.moveMin);
  });

  it('não sorteia corte com a Selic no piso nem alta com a Selic no teto', () => {
    const atFloor = { ...market, selic: SIMULATION.selicFloorForCuts };
    const atCeiling = { ...market, selic: SIMULATION.selicCeilingForHikes };
    for (let i = 0; i < 1000; i++) {
      expect(chooseEventKind(rnd, atFloor)).not.toBe('selicCut');
      expect(chooseEventKind(rnd, atCeiling)).not.toBe('selicHike');
    }
  });

  it('a direção do Copom segue a curva: taxa pré bem acima da Selic favorece alta', () => {
    expect(hikeProbability(market)).toBeCloseTo(0.5, 12);
    expect(hikeProbability({ ...market, nominalRate: market.selic + 0.02 })).toBeGreaterThan(0.5);
    expect(hikeProbability({ ...market, nominalRate: market.selic - 0.01 })).toBeLessThan(0.5);
  });
});

describe('exemplo numérico do README', () => {
  it('corte de 0,50 p.p. com 0,75 p.p. esperado: impactos por classe e por carteira', () => {
    const r = classReturns(copom(-0.0075, -0.005));
    expect(formatReturn(r.floating)).toBe('0,00%');
    expect(formatReturn(r.nominal)).toBe('−0,44%');
    expect(formatReturn(r.inflationLinked)).toBe('−0,60%');
    expect(formatReturn(r.equityBr)).toBe('−0,55%');
    expect(formatReturn(r.offshore)).toBe('−0,50%');
    const byPortfolio = PORTFOLIOS.map((p) => formatReturn(sumAllocation(contributions(p.weights, r))));
    expect(byPortfolio).toEqual(['−0,26%', '−0,37%', '−0,48%']);
  });

  it('sensibilidade a juros das carteiras na tabela de parâmetros', () => {
    const values = PORTFOLIOS.map((p) => formatReturn(-rateSensitivity(p.weights) / 100));
    expect(values).toEqual(['−2,10%', '−2,58%', '−2,95%']);
  });
});
