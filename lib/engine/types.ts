/**
 * Tipos do motor de simulação.
 *
 * Convenção de unidades: toda taxa, variação de taxa e retorno é um número
 * decimal. 0.105 = 10,50% a.a.; 0.0025 = 0,25 p.p.; -0.0044 = -0,44%.
 * A conversão para texto acontece só em lib/format.ts.
 */

export type AssetClassId = 'floating' | 'nominal' | 'inflationLinked' | 'equityBr' | 'offshore';

export type PortfolioId = 'conservative' | 'moderate' | 'aggressive';

export type EventKind = 'selicCut' | 'selicHike' | 'ipcaAbove' | 'ipcaBelow' | 'usdUp' | 'usdDown';

export type EventFamily = 'copom' | 'ipca' | 'fx';

/** Como o ativo rende entre um evento e outro. */
export type CarryKind = 'cdi' | 'nominal' | 'real' | 'none';

export interface MarketState {
  /** Meta da Selic, a.a. */
  selic: number;
  /** CDI, a.a. (Selic menos um spread fixo). */
  cdi: number;
  /** IPCA esperado para os próximos 12 meses. */
  expectedInflation: number;
  /** Taxa do vértice prefixado, a.a. */
  nominalRate: number;
  /** Juro real do vértice IPCA+, a.a. */
  realRate: number;
  /** Cotação do dólar em reais. */
  usdBrl: number;
  /** Ibovespa simulado: base × índice de preço da classe Ações Brasil. */
  ibovespa: number;
}

export interface AssetParams {
  id: AssetClassId;
  label: string;
  shortLabel: string;
  carry: CarryKind;
  /** Duration modificada, em anos. Zero para quem não é marcado por taxa. */
  duration: number;
  /** Taxa que marca o preço pela duration: nominal (prefixado) ou real (IPCA+). */
  durationRate: 'nominal' | 'real' | null;
  /** Se o valor nominal é corrigido pela surpresa do IPCA (IPCA+). */
  inflationIndexed: boolean;
  /** Ações: % de queda para cada 1 p.p. de alta na taxa nominal. */
  rateSensitivity: number;
  /** % de variação do preço para cada 1% de alta do dólar. */
  fxSensitivity: number;
}

export type Allocation = Record<AssetClassId, number>;

export interface PortfolioDefinition {
  id: PortfolioId;
  name: string;
  client: string;
  initialValue: number;
  weights: Allocation;
}

/** Resultado do sorteio de um evento: o que se esperava e o que aconteceu. */
export interface EventDraw {
  kind: EventKind;
  /**
   * Copom: variação esperada da Selic. IPCA: inflação esperada do mês.
   * Câmbio: cotação esperada (a do dia anterior).
   */
  expected: number;
  realized: number;
  /**
   * Copom e IPCA: realizado − esperado (decimal, em p.p.).
   * Câmbio: variação percentual da cotação (realizado / esperado − 1).
   */
  surprise: number;
}

/** Variação de cada indicador provocada por um evento. */
export interface MarketShock {
  selic: number;
  nominalRate: number;
  realRate: number;
  expectedInflation: number;
  /** Variação percentual do dólar. */
  usdPct: number;
  /** Correção extra do valor nominal do IPCA+ (surpresa do IPCA do mês). */
  indexation: number;
}

export type ImpactFactor = 'nominalRate' | 'realRate' | 'indexation' | 'fx';

export interface ImpactComponent {
  factor: ImpactFactor;
  /** Variação do fator (p.p. para taxas e indexação, % para o dólar). */
  change: number;
  /** Multiplicador aplicado: −duration, −sensibilidade a juros, sensibilidade ao câmbio. */
  sensitivity: number;
  /** change × sensitivity: o pedaço do retorno que vem deste fator. */
  contribution: number;
}

export interface ClassImpact {
  asset: AssetClassId;
  /** Sempre igual à soma das contribuições. */
  totalReturn: number;
  components: ImpactComponent[];
  explanation: string;
  formula: string;
}

export interface PortfolioImpact {
  portfolio: PortfolioId;
  /** Retorno da carteira causado só pelo evento (sem o carrego do dia). */
  eventReturn: number;
  /** Ganho ou perda em reais causado pelo evento. */
  eventPnl: number;
  /** Peso da classe antes do evento × retorno da classe. */
  contributions: Allocation;
  explanation: string;
}

export interface MarketEvent {
  id: number;
  day: number;
  kind: EventKind;
  family: EventFamily;
  manual: boolean;
  expected: number;
  realized: number;
  surprise: number;
  headline: string;
  summary: string;
  marketBefore: MarketState;
  marketAfter: MarketState;
  shock: MarketShock;
  classImpacts: ClassImpact[];
  portfolioImpacts: PortfolioImpact[];
}

export interface PortfolioState {
  id: PortfolioId;
  /** Cotas de cada classe. Fixas: não há rebalanceamento. */
  units: Allocation;
  value: number;
  /** Valor no fechamento do dia anterior. */
  previousValue: number;
}

export interface HistoryPoint {
  day: number;
  values: Record<PortfolioId, number>;
  /** CDI acumulado desde o início, base 1. */
  cdiIndex: number;
  eventId: number | null;
}

export interface SimState {
  seed: number;
  /** Estado do gerador pseudoaleatório. Guardado aqui para o passo ser uma função pura. */
  rng: number;
  /** Dias úteis desde o início. */
  day: number;
  daysToNextEvent: number;
  market: MarketState;
  /** Índice de preço de cada classe, base 1. */
  prices: Allocation;
  cdiIndex: number;
  portfolios: PortfolioState[];
  events: MarketEvent[];
  history: HistoryPoint[];
}

export interface StepOptions {
  /** Dispara um evento neste dia, fora do calendário normal. */
  forceEvent?: EventKind | 'random';
}
