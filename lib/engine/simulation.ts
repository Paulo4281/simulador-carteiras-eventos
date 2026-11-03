/**
 * Laço da simulação. step() é uma função pura: recebe um estado e devolve o
 * próximo, sem tocar em relógio, Math.random ou qualquer estado externo.
 * Mesma seed + mesma sequência de ações = mesmo resultado.
 */
import { ASSETS, ASSET_CLASS_IDS, FAMILY_OF, INITIAL_MARKET, PORTFOLIOS, SIMULATION } from './config';
import { applyShock, chooseEventKind, drawEvent, isEventAvailable, shockFromEvent } from './events';
import { explainClassImpact, explainPortfolio, formulaFor, summarizeEvent, type ExplainContext } from './explain';
import { buildHeadline } from './headlines';
import {
  contributions,
  currentWeights,
  initialUnits,
  mapAllocation,
  portfolioValue,
  sumAllocation,
} from './portfolios';
import { dailyCarry, priceImpact } from './pricing';
import { RandomStream, roundTo, seedToState } from './rng';
import type {
  Allocation,
  ClassImpact,
  EventKind,
  HistoryPoint,
  MarketEvent,
  MarketState,
  PortfolioImpact,
  PortfolioState,
  SimState,
  StepOptions,
} from './types';

export function initialMarket(): MarketState {
  return {
    ...INITIAL_MARKET,
    cdi: roundTo(INITIAL_MARKET.selic - SIMULATION.cdiSpread, 10),
    ibovespa: SIMULATION.ibovespaBase,
  };
}

/** Seeds são inteiros de 32 bits sem sinal. */
export function normalizeSeed(seed: number): number {
  return Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) % 4294967296 : 0;
}

export function createInitialState(seed: number): SimState {
  const normalized = normalizeSeed(seed);
  const prices = mapAllocation(() => 1);
  const portfolios: PortfolioState[] = PORTFOLIOS.map((definition) => {
    const units = initialUnits(definition);
    const value = portfolioValue(units, prices);
    return { id: definition.id, units, value, previousValue: value };
  });

  return {
    seed: normalized,
    rng: seedToState(normalized),
    day: 0,
    daysToNextEvent: SIMULATION.daysBetweenEvents,
    market: initialMarket(),
    prices,
    cdiIndex: 1,
    portfolios,
    events: [],
    history: [historyPoint(0, portfolios, 1, null)],
  };
}

export function step(state: SimState, options: StepOptions = {}): SimState {
  const rnd = new RandomStream(state.rng);
  const day = state.day + 1;

  // 1. Carrego do dia, com as taxas vigentes antes de qualquer evento.
  //    Uma Selic nova só passa a render a partir do dia útil seguinte.
  let prices = mapAllocation((id) => state.prices[id] * (1 + dailyCarry(ASSETS[id], state.market)));
  const cdiIndex = state.cdiIndex * (1 + dailyCarry(ASSETS.floating, state.market));
  let market = state.market;
  let events = state.events;
  let eventId: number | null = null;
  let daysToNextEvent = state.daysToNextEvent - 1;

  // 2. Evento do calendário ou disparado manualmente.
  const forced = options.forceEvent;
  if (forced !== undefined || daysToNextEvent <= 0) {
    const kind =
      forced !== undefined && forced !== 'random' && isEventAvailable(forced, market)
        ? forced
        : chooseEventKind(rnd, market);
    const event = resolveEvent(rnd, state, { day, kind, manual: forced !== undefined, prices, market });
    prices = mapAllocation((id) => prices[id] * (1 + classReturn(event.classImpacts, id)));
    market = event.marketAfter;
    events = [...events, event];
    eventId = event.id;
    daysToNextEvent = SIMULATION.daysBetweenEvents;
  }

  market = { ...market, ibovespa: SIMULATION.ibovespaBase * prices.equityBr };
  const portfolios = state.portfolios.map((p) => ({
    ...p,
    previousValue: p.value,
    value: portfolioValue(p.units, prices),
  }));

  return {
    ...state,
    rng: rnd.state,
    day,
    daysToNextEvent,
    market,
    prices,
    cdiIndex,
    portfolios,
    events,
    history: [...state.history, historyPoint(day, portfolios, cdiIndex, eventId)],
  };
}

interface EventContext {
  day: number;
  kind: EventKind;
  manual: boolean;
  /** Preços já com o carrego do dia. */
  prices: Allocation;
  market: MarketState;
}

function resolveEvent(rnd: RandomStream, state: SimState, ctx: EventContext): MarketEvent {
  const before = ctx.market;
  const draw = drawEvent(rnd, before, ctx.kind);
  const shock = shockFromEvent(draw);

  const impacts = ASSET_CLASS_IDS.map((id) => ({ id, impact: priceImpact(ASSETS[id], shock) }));
  const returns = mapAllocation((id) => impacts.find((x) => x.id === id)?.impact.totalReturn ?? 0);
  const equityPrice = ctx.prices.equityBr * (1 + returns.equityBr);
  const after: MarketState = {
    ...applyShock(before, shock),
    ibovespa: SIMULATION.ibovespaBase * equityPrice,
  };
  const explainCtx: ExplainContext = { draw, before, after };

  const classImpacts: ClassImpact[] = impacts.map(({ id, impact }) => ({
    asset: id,
    totalReturn: impact.totalReturn,
    components: impact.components,
    explanation: explainClassImpact(ASSETS[id], impact, explainCtx),
    formula: formulaFor(impact),
  }));

  const portfolioImpacts: PortfolioImpact[] = PORTFOLIOS.map((definition, i) => {
    const portfolio = state.portfolios[i];
    if (!portfolio || portfolio.id !== definition.id) throw new Error('Carteiras fora de ordem');
    const valueBefore = portfolioValue(portfolio.units, ctx.prices);
    const weights = currentWeights(portfolio.units, ctx.prices);
    const contribs = contributions(weights, returns);
    const eventReturn = sumAllocation(contribs);
    const eventPnl = valueBefore * eventReturn;
    return {
      portfolio: definition.id,
      eventReturn,
      eventPnl,
      contributions: contribs,
      explanation: explainPortfolio(definition, eventReturn, eventPnl, contribs),
    };
  });

  return {
    id: state.events.length + 1,
    day: ctx.day,
    kind: ctx.kind,
    family: FAMILY_OF[ctx.kind],
    manual: ctx.manual,
    expected: draw.expected,
    realized: draw.realized,
    surprise: draw.surprise,
    headline: buildHeadline(rnd, draw, after),
    summary: summarizeEvent(explainCtx),
    marketBefore: before,
    marketAfter: after,
    shock,
    classImpacts,
    portfolioImpacts,
  };
}

function classReturn(impacts: ClassImpact[], id: keyof Allocation): number {
  return impacts.find((impact) => impact.asset === id)?.totalReturn ?? 0;
}

function historyPoint(
  day: number,
  portfolios: PortfolioState[],
  cdiIndex: number,
  eventId: number | null,
): HistoryPoint {
  const valueOf = (id: PortfolioState['id']) => portfolios.find((p) => p.id === id)?.value ?? 0;
  return {
    day,
    values: {
      conservative: valueOf('conservative'),
      moderate: valueOf('moderate'),
      aggressive: valueOf('aggressive'),
    },
    cdiIndex,
    eventId,
  };
}
