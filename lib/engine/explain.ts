/**
 * Explicações geradas a partir dos números da simulação.
 *
 * Nenhum texto aqui é fixo por evento: cada frase lê a variação real do
 * indicador, o parâmetro do ativo e a contribuição calculada no pricing.
 */
import {
  formatBRLChange,
  formatMultiplier,
  formatNumber,
  formatPercent,
  formatPp,
  formatPpChange,
  formatRate,
  formatReturn,
  formatUsdBrl,
} from '../format';
import { ASSETS, ASSET_CLASS_IDS, FAMILY_OF } from './config';
import type { PriceImpact } from './pricing';
import type {
  Allocation,
  AssetClassId,
  AssetParams,
  EventDraw,
  ImpactComponent,
  ImpactFactor,
  MarketState,
  PortfolioDefinition,
} from './types';

const EPSILON = 1e-12;

function isZero(value: number): boolean {
  return Math.abs(value) < EPSILON;
}

function verb(change: number): string {
  return change > 0 ? 'subiu' : 'caiu';
}

function findComponent(impact: PriceImpact, factor: ImpactFactor): ImpactComponent | undefined {
  return impact.components.find((c) => c.factor === factor);
}

export interface ExplainContext {
  draw: EventDraw;
  before: MarketState;
  after: MarketState;
}

function isPricedInCopom(draw: EventDraw): boolean {
  return FAMILY_OF[draw.kind] === 'copom' && isZero(draw.surprise);
}

/** "o corte de 0,50 p.p." ou "a alta de 0,50 p.p." */
function decisionNoun(draw: EventDraw): string {
  const size = formatPp(draw.realized);
  return draw.kind === 'selicCut' ? `o corte de ${size}` : `a alta de ${size}`;
}

/** Frase para um fator que não se moveu. */
function unchanged(subject: string, draw: EventDraw): string {
  return isPricedInCopom(draw)
    ? `${subject} não mudou: ${decisionNoun(draw)} já estava no preço.`
    : `${subject} não mudou.`;
}

// ---------------------------------------------------------------------------
// Explicação por classe de ativo

export function explainClassImpact(asset: AssetParams, impact: PriceImpact, ctx: ExplainContext): string {
  switch (asset.id) {
    case 'floating':
      return explainFloating(ctx);
    case 'nominal':
      return explainNominal(asset, impact, ctx);
    case 'inflationLinked':
      return explainInflationLinked(asset, impact, ctx);
    case 'equityBr':
      return explainEquity(asset, impact, ctx);
    case 'offshore':
      return explainOffshore(impact, ctx);
  }
}

function explainFloating({ draw, before, after }: ExplainContext): string {
  if (FAMILY_OF[draw.kind] === 'copom') {
    return (
      `Sem marcação a mercado: o título acompanha o CDI. Com a Selic em ${formatRate(after.selic)}, ` +
      `o CDI vai de ${formatRate(before.cdi)} para ${formatRate(after.cdi)} ao ano a partir do próximo dia útil.`
    );
  }
  return `Sem marcação a mercado. O evento não muda a Selic, então o CDI segue em ${formatRate(after.cdi)} ao ano.`;
}

function explainNominal(asset: AssetParams, impact: PriceImpact, { draw }: ExplainContext): string {
  const rate = findComponent(impact, 'nominalRate');
  if (!rate || isZero(rate.change)) return unchanged('A taxa nominal', draw);
  return (
    `A taxa nominal ${verb(rate.change)} ${formatPp(rate.change)} ` +
    `e a duration é de ${formatMultiplier(asset.duration)} anos.`
  );
}

function explainInflationLinked(asset: AssetParams, impact: PriceImpact, { draw }: ExplainContext): string {
  const rate = findComponent(impact, 'realRate');
  const indexation = findComponent(impact, 'indexation');
  const sentences: string[] = [];

  if (!rate || isZero(rate.change)) {
    sentences.push(unchanged('O juro real', draw));
  } else {
    const partial = indexation ? ` (${formatReturn(rate.contribution)})` : '';
    sentences.push(
      `O juro real ${verb(rate.change)} ${formatPp(rate.change)} ` +
        `e a duration é de ${formatMultiplier(asset.duration)} anos${partial}.`,
    );
  }
  if (indexation) {
    const above = indexation.change > 0;
    sentences.push(
      `O IPCA do mês veio ${formatPp(indexation.change)} ${above ? 'acima' : 'abaixo'} do esperado, ` +
        `e a correção do valor do título ${above ? 'soma' : 'tira'} ${formatPercent(indexation.contribution)}.`,
    );
  }
  return sentences.join(' ');
}

function explainEquity(asset: AssetParams, impact: PriceImpact, { draw }: ExplainContext): string {
  const rate = findComponent(impact, 'nominalRate');
  const fx = findComponent(impact, 'fx');
  const rateMoved = rate !== undefined && !isZero(rate.change);
  const fxMoved = fx !== undefined && !isZero(fx.change);

  if (!rateMoved && !fxMoved) {
    return isPricedInCopom(draw)
      ? `Nem os juros nem o dólar mudaram: ${decisionNoun(draw)} já estava no preço.`
      : 'Nem os juros nem o dólar mudaram.';
  }

  const sentences: string[] = [];
  if (rateMoved) {
    sentences.push(
      `A taxa nominal ${verb(rate.change)} ${formatPp(rate.change)}, o que ${contributionVerb(rate.contribution)} ` +
        `(sensibilidade a juros de ${formatMultiplier(asset.rateSensitivity)}).`,
    );
  } else {
    sentences.push('A taxa nominal não mudou.');
  }
  if (fxMoved) {
    sentences.push(
      `O dólar ${verb(fx.change)} ${formatPercent(fx.change)}, o que ${contributionVerb(fx.contribution)} ` +
        `(sensibilidade ao câmbio de ${formatMultiplier(asset.fxSensitivity)}).`,
    );
  }
  return sentences.join(' ');
}

/** "soma 0,15% ao preço" ou "tira 0,70% do preço". */
function contributionVerb(contribution: number): string {
  return contribution > 0
    ? `soma ${formatPercent(contribution)} ao preço`
    : `tira ${formatPercent(contribution)} do preço`;
}

function explainOffshore(impact: PriceImpact, { draw, before, after }: ExplainContext): string {
  const fx = findComponent(impact, 'fx');
  if (!fx || isZero(fx.change)) {
    return isPricedInCopom(draw)
      ? unchanged('O dólar', draw)
      : 'O dólar não mudou, e o ativo só reage ao câmbio.';
  }
  return (
    `O dólar ${verb(fx.change)} ${formatPercent(fx.change)}, de ${formatUsdBrl(before.usdBrl)} ` +
    `para ${formatUsdBrl(after.usdBrl)}. O ativo é cotado em dólar, sem hedge.`
  );
}

// ---------------------------------------------------------------------------
// Conta exibida ao lado da explicação: "−2,5 × (+0,175 p.p.) = −0,44%"

function changeText(component: ImpactComponent): string {
  return component.factor === 'fx' ? formatReturn(component.change) : formatPpChange(component.change);
}

export function formulaFor(impact: PriceImpact): string {
  if (impact.components.length === 0) return 'sem marcação';
  const terms = impact.components.map((c, i) => {
    const magnitude = formatMultiplier(Math.abs(c.sensitivity));
    const sign = c.sensitivity < 0 ? (i === 0 ? '−' : ' − ') : i === 0 ? '' : ' + ';
    return `${sign}${magnitude} × (${changeText(c)})`;
  });
  return `${terms.join('')} = ${formatReturn(impact.totalReturn)}`;
}

// ---------------------------------------------------------------------------
// Leitura do evento

export interface DrawDescription {
  measure: string;
  expected: string;
  realized: string;
  surprise: string;
}

function monthlyInflation(value: number): string {
  return `${formatNumber(value * 100)}%`;
}

export function describeDraw(draw: EventDraw): DrawDescription {
  switch (FAMILY_OF[draw.kind]) {
    case 'copom':
      return {
        measure: 'Variação da Selic',
        expected: formatPpChange(draw.expected),
        realized: formatPpChange(draw.realized),
        surprise: formatPpChange(draw.surprise),
      };
    case 'ipca':
      return {
        measure: 'IPCA do mês',
        expected: monthlyInflation(draw.expected),
        realized: monthlyInflation(draw.realized),
        surprise: formatPpChange(draw.surprise),
      };
    case 'fx':
      return {
        measure: 'Dólar (R$/US$)',
        expected: formatUsdBrl(draw.expected),
        realized: formatUsdBrl(draw.realized),
        surprise: formatReturn(draw.surprise),
      };
  }
}

export function summarizeEvent({ draw, after }: ExplainContext): string {
  const realized = formatPp(draw.realized);
  const expected = formatPp(draw.expected);
  const surprise = formatPp(draw.surprise);

  switch (draw.kind) {
    case 'selicCut':
      if (isZero(draw.surprise)) {
        return (
          `O Copom cortou a Selic em ${realized}, para ${formatRate(after.selic)}, exatamente como o mercado esperava. ` +
          'Sem surpresa, a curva de juros não se move: o corte já estava no preço. Só o CDI muda.'
        );
      }
      return draw.surprise > 0
        ? `O Copom cortou ${realized}, menos que os ${expected} esperados. Para o mercado, é uma surpresa de alta de ${surprise} nos juros: a curva sobe mesmo com a Selic caindo para ${formatRate(after.selic)}.`
        : `O Copom cortou ${realized}, mais que os ${expected} esperados. A surpresa de ${surprise} para baixo faz a curva de juros cair além do que já estava no preço.`;

    case 'selicHike':
      if (isZero(draw.surprise)) {
        return (
          `O Copom subiu a Selic em ${realized}, para ${formatRate(after.selic)}, exatamente como o mercado esperava. ` +
          'Sem surpresa, a curva de juros não se move: a alta já estava no preço. Só o CDI muda.'
        );
      }
      return draw.surprise > 0
        ? `O Copom subiu ${realized}, mais que os ${expected} esperados. A surpresa de ${surprise} para cima empurra a curva de juros além do que já estava no preço.`
        : `O Copom subiu ${realized}, menos que os ${expected} esperados. Para o mercado, é uma surpresa de queda de ${surprise} nos juros: a curva cai mesmo com a Selic subindo para ${formatRate(after.selic)}.`;

    case 'ipcaAbove':
      return (
        `O IPCA do mês veio em ${monthlyInflation(draw.realized)}, acima dos ${monthlyInflation(draw.expected)} esperados ` +
        `(surpresa de ${formatPpChange(draw.surprise)}). A inflação esperada sobe, o mercado passa a precificar um Copom ` +
        'mais duro e os títulos IPCA+ são corrigidos pela inflação maior.'
      );

    case 'ipcaBelow': {
      const deflation = draw.realized < 0 ? ' (deflação)' : '';
      return (
        `O IPCA do mês veio em ${monthlyInflation(draw.realized)}${deflation}, abaixo dos ${monthlyInflation(draw.expected)} esperados ` +
        `(surpresa de ${formatPpChange(draw.surprise)}). A inflação esperada cai, o mercado vê espaço para juros menores ` +
        'e os títulos IPCA+ são corrigidos por uma inflação menor.'
      );
    }

    case 'usdUp':
      return (
        `O dólar subiu ${formatPercent(draw.surprise)}, para ${formatUsdBrl(draw.realized)}, sem que o mercado esperasse. ` +
        'O câmbio mais alto pressiona a inflação esperada e o prêmio de risco, e a curva de juros sobe.'
      );

    case 'usdDown':
      return (
        `O dólar caiu ${formatPercent(draw.surprise)}, para ${formatUsdBrl(draw.realized)}, sem que o mercado esperasse. ` +
        'O câmbio mais baixo alivia a inflação esperada e o prêmio de risco, e a curva de juros cai.'
      );
  }
}

// ---------------------------------------------------------------------------
// Explicação por carteira

/** Contribuições abaixo disso (0,001 p.p.) não são citadas. */
const RELEVANT_CONTRIBUTION = 1e-5;

export function explainPortfolio(
  definition: PortfolioDefinition,
  eventReturn: number,
  eventPnl: number,
  contributions: Allocation,
): string {
  const relevant = ASSET_CLASS_IDS.filter((id) => Math.abs(contributions[id]) >= RELEVANT_CONTRIBUTION);
  if (relevant.length === 0) {
    return `${definition.name} não mudou com o evento: nenhuma classe da carteira foi remarcada.`;
  }
  if (Math.round(Math.abs(eventReturn) * 10_000) === 0) {
    return `${definition.name} ficou estável com o evento (${formatBRLChange(eventPnl)}): os efeitos das classes se compensaram.`;
  }

  const direction = Math.sign(eventReturn);
  const byMagnitude = (a: AssetClassId, b: AssetClassId) =>
    Math.abs(contributions[b]) - Math.abs(contributions[a]);
  const drivers = relevant.filter((id) => Math.sign(contributions[id]) === direction).sort(byMagnitude);
  const offsets = relevant.filter((id) => Math.sign(contributions[id]) === -direction).sort(byMagnitude);

  const sentences = [
    `${definition.name} ${direction > 0 ? 'subiu' : 'caiu'} ${formatPercent(eventReturn)} com o evento (${formatBRLChange(eventPnl)}).`,
  ];
  const main = drivers[0];
  if (main) {
    const label = ASSETS[main].label;
    const value = formatPpChange(contributions[main], 2);
    sentences.push(
      direction < 0 ? `O que mais pesou foi ${label} (${value}).` : `A maior contribuição veio de ${label} (${value}).`,
    );
  }
  const offset = offsets[0];
  if (offset) {
    sentences.push(`${ASSETS[offset].label} foi na direção contrária (${formatPpChange(contributions[offset], 2)}).`);
  }
  return sentences.join(' ');
}
