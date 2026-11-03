import { describe, expect, it } from 'vitest';
import {
  formatBRL,
  formatMultiplier,
  formatPp,
  formatPpChange,
  formatRate,
  formatReturn,
} from '../../lib/format';
import { ASSETS, PORTFOLIOS } from '../../lib/engine/config';
import { applyShock, shockFromEvent } from '../../lib/engine/events';
import { explainClassImpact, explainPortfolio, formulaFor, summarizeEvent } from '../../lib/engine/explain';
import { priceImpact } from '../../lib/engine/pricing';
import { createInitialState, initialMarket, step } from '../../lib/engine/simulation';
import type { EventDraw, MarketEvent, SimState } from '../../lib/engine/types';
import { copom, shock } from './helpers';

function context(draw: EventDraw) {
  const before = initialMarket();
  return { draw, before, after: applyShock(before, shockFromEvent(draw)) };
}

describe('explicação por classe', () => {
  it('reproduz o exemplo do enunciado: prefixado +1,80% com queda de 0,50 p.p. e duration de 3,6 anos', () => {
    const asset = { ...ASSETS.nominal, duration: 3.6 };
    const impact = priceImpact(asset, shock({ nominalRate: -0.005 }));
    const text = explainClassImpact(asset, impact, context(copom(-0.0025, -0.0075)));
    expect(formatReturn(impact.totalReturn)).toBe('+1,80%');
    expect(text).toBe('A taxa nominal caiu 0,50 p.p. e a duration é de 3,6 anos.');
  });

  it('cita os números reais de um evento da simulação', () => {
    let state: SimState = createInitialState(77);
    let event: MarketEvent | undefined;
    while (!event || event.surprise === 0) {
      state = step(state, { forceEvent: 'selicCut' });
      event = state.events.at(-1);
    }
    const nominal = event.classImpacts.find((c) => c.asset === 'nominal')!;
    expect(nominal.explanation).toContain(formatPp(event.shock.nominalRate));
    expect(nominal.explanation).toContain(`${formatMultiplier(ASSETS.nominal.duration)} anos`);

    const floating = event.classImpacts.find((c) => c.asset === 'floating')!;
    expect(floating.explanation).toContain(formatRate(event.marketBefore.cdi));
    expect(floating.explanation).toContain(formatRate(event.marketAfter.cdi));
  });

  it('sem surpresa, diz que o movimento já estava no preço', () => {
    const ctx = context(copom(-0.005, -0.005));
    const impact = priceImpact(ASSETS.nominal, shockFromEvent(ctx.draw));
    expect(explainClassImpact(ASSETS.nominal, impact, ctx)).toBe(
      'A taxa nominal não mudou: o corte de 0,50 p.p. já estava no preço.',
    );
    expect(summarizeEvent(ctx)).toContain('já estava no preço');
  });

  it('corte menor que o esperado é explicado como surpresa de alta nos juros', () => {
    const summary = summarizeEvent(context(copom(-0.0075, -0.005)));
    expect(summary).toContain('menos que os 0,75 p.p. esperados');
    expect(summary).toContain('surpresa de alta de 0,25 p.p.');
  });

  it('IPCA+ separa o efeito do juro real e o da correção pela inflação', () => {
    const draw: EventDraw = { kind: 'ipcaAbove', expected: 0.003, realized: 0.0045, surprise: 0.0015 };
    const impact = priceImpact(ASSETS.inflationLinked, shockFromEvent(draw));
    const text = explainClassImpact(ASSETS.inflationLinked, impact, context(draw));
    expect(text).toContain('O juro real subiu 0,03 p.p.');
    expect(text).toContain('0,15 p.p. acima do esperado');
    expect(text).toContain('soma 0,15%');
  });

  it('a conta exibida termina no impacto calculado', () => {
    const impact = priceImpact(ASSETS.equityBr, shock({ nominalRate: 0.00175, usdPct: -0.005 }));
    expect(formulaFor(impact)).toBe('−4,0 × (+0,175 p.p.) − 0,3 × (−0,50%) = −0,55%');
    expect(formulaFor(priceImpact(ASSETS.floating, shock({ nominalRate: 0.01 })))).toBe('sem marcação');
  });

  it('em todos os eventos de uma simulação longa, as contribuições somam o impacto', () => {
    let state = createInitialState(31);
    for (let i = 0; i < 1000; i++) state = step(state);
    for (const event of state.events) {
      for (const impact of event.classImpacts) {
        const sum = impact.components.reduce((acc, c) => acc + c.contribution, 0);
        expect(impact.totalReturn).toBeCloseTo(sum, 15);
        if (impact.components.length > 0) {
          expect(impact.formula.endsWith(formatReturn(impact.totalReturn))).toBe(true);
        }
        expect(impact.explanation.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('explicação por carteira', () => {
  const conservative = PORTFOLIOS[0]!;

  it('aponta a classe que mais pesou e a que foi na direção contrária', () => {
    const contribs = { floating: 0, nominal: -0.0009, inflationLinked: -0.0012, equityBr: -0.0006, offshore: 0.0003 };
    const total = -0.0024;
    const text = explainPortfolio(conservative, total, -1200, contribs);
    expect(text).toBe(
      'Conservadora caiu 0,24% com o evento (−R$ 1.200). O que mais pesou foi IPCA+ (−0,12 p.p.). ' +
        'Exterior (USD) foi na direção contrária (+0,03 p.p.).',
    );
  });

  it('carteira sem nenhuma remarcação diz isso', () => {
    const zero = { floating: 0, nominal: 0, inflationLinked: 0, equityBr: 0, offshore: 0 };
    expect(explainPortfolio(conservative, 0, 0, zero)).toBe(
      'Conservadora não mudou com o evento: nenhuma classe da carteira foi remarcada.',
    );
  });
});

describe('formatação', () => {
  it('usa vírgula decimal, ponto de milhar e sinal de menos tipográfico', () => {
    expect(formatReturn(-0.0044)).toBe('−0,44%');
    expect(formatPpChange(0.00175)).toBe('+0,175 p.p.');
    expect(formatPpChange(-0.005)).toBe('−0,50 p.p.');
    expect(formatBRL(1234567.8)).toBe('R$ 1.234.568');
  });

  it('não mostra −0,00', () => {
    expect(formatReturn(-0.000001)).toBe('0,00%');
  });
});
