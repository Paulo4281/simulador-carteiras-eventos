/**
 * Todos os parâmetros do modelo ficam neste arquivo.
 *
 * Os números são ilustrativos e fictícios: foram escolhidos para ter ordem de
 * grandeza plausível no mercado brasileiro, não estimados a partir de dados.
 * Unidades em decimal (0.0025 = 0,25 p.p.; 0.03 = 3%).
 */
import type {
  AssetClassId,
  AssetParams,
  EventFamily,
  EventKind,
  PortfolioDefinition,
} from './types';

export const SIMULATION = {
  /** Convenção brasileira: 252 dias úteis por ano. */
  businessDaysPerYear: 252,
  /** Um evento a cada 5 dias úteis. */
  daysBetweenEvents: 5,
  /** CDI = Selic − 0,10 p.p. */
  cdiSpread: 0.001,
  /** Ibovespa simulado no dia zero. */
  ibovespaBase: 125_000,
  /** Sem cortes com a Selic neste nível ou abaixo. */
  selicFloorForCuts: 0.05,
  /** Sem altas com a Selic neste nível ou acima. */
  selicCeilingForHikes: 0.16,
} as const;

export const INITIAL_MARKET = {
  selic: 0.105,
  expectedInflation: 0.042,
  nominalRate: 0.108,
  realRate: 0.062,
  usdBrl: 5.2,
} as const;

export const ASSET_CLASS_IDS: readonly AssetClassId[] = [
  'floating',
  'nominal',
  'inflationLinked',
  'equityBr',
  'offshore',
];

export const ASSETS: Readonly<Record<AssetClassId, AssetParams>> = {
  floating: {
    id: 'floating',
    label: 'Pós-fixado (CDI)',
    shortLabel: 'Pós',
    carry: 'cdi',
    duration: 0,
    durationRate: null,
    inflationIndexed: false,
    rateSensitivity: 0,
    fxSensitivity: 0,
  },
  nominal: {
    id: 'nominal',
    label: 'Prefixado',
    shortLabel: 'Pré',
    carry: 'nominal',
    duration: 2.5,
    durationRate: 'nominal',
    inflationIndexed: false,
    rateSensitivity: 0,
    fxSensitivity: 0,
  },
  inflationLinked: {
    id: 'inflationLinked',
    label: 'IPCA+',
    shortLabel: 'IPCA+',
    carry: 'real',
    duration: 6.0,
    durationRate: 'real',
    inflationIndexed: true,
    rateSensitivity: 0,
    fxSensitivity: 0,
  },
  equityBr: {
    id: 'equityBr',
    label: 'Ações Brasil',
    shortLabel: 'Ações',
    carry: 'none',
    duration: 0,
    durationRate: null,
    inflationIndexed: false,
    rateSensitivity: 4.0,
    fxSensitivity: -0.3,
  },
  offshore: {
    id: 'offshore',
    label: 'Exterior (USD)',
    shortLabel: 'Exterior',
    carry: 'none',
    duration: 0,
    durationRate: null,
    inflationIndexed: false,
    rateSensitivity: 0,
    fxSensitivity: 1.0,
  },
};

export const PORTFOLIOS: readonly PortfolioDefinition[] = [
  {
    id: 'conservative',
    name: 'Conservadora',
    client: 'Cliente 0142',
    initialValue: 500_000,
    weights: { floating: 0.5, nominal: 0.2, inflationLinked: 0.2, equityBr: 0.1, offshore: 0 },
  },
  {
    id: 'moderate',
    name: 'Moderada',
    client: 'Cliente 0387',
    initialValue: 1_000_000,
    weights: { floating: 0.3, nominal: 0.15, inflationLinked: 0.2, equityBr: 0.25, offshore: 0.1 },
  },
  {
    id: 'aggressive',
    name: 'Arrojada',
    client: 'Cliente 0915',
    initialValue: 2_000_000,
    weights: { floating: 0.1, nominal: 0.1, inflationLinked: 0.15, equityBr: 0.45, offshore: 0.2 },
  },
];

/**
 * Transmissão: quanto cada indicador se move por unidade de surpresa.
 * Todos os coeficientes são multiplicadores sobre decimais, então valem
 * tanto como "p.p. por p.p." quanto como "p.p. por 1% de dólar".
 */
export const TRANSMISSION = {
  /** s = Selic realizada − Selic esperada. */
  copom: {
    /** O vértice pré, mais curto, reprecifica o caminho da Selic. */
    nominalRate: 0.7,
    /** O vértice real, mais longo, reage menos. */
    realRate: 0.4,
    /** Surpresa de alta ancora a inflação esperada. */
    expectedInflation: -0.1,
    /** Juro mais alto que o esperado atrai capital: o dólar cai (carry). */
    usdPct: -2.0,
  },
  /** u = IPCA do mês realizado − esperado. */
  ipca: {
    /** Inflação maior pede Copom mais duro e mais prêmio na curva. */
    nominalRate: 0.8,
    realRate: 0.2,
    /** Parte da surpresa mensal persiste na expectativa de 12 meses. */
    expectedInflation: 0.6,
    /** O valor nominal do IPCA+ é corrigido pela inflação realizada. */
    indexation: 1.0,
  },
  /** d = variação percentual do dólar. */
  fx: {
    /** Repasse cambial e prêmio de risco sobem juntos com o dólar. */
    nominalRate: 0.05,
    realRate: 0.03,
    expectedInflation: 0.03,
  },
} as const;

/** Faixas usadas no sorteio dos eventos. */
export const EVENT_RANGES = {
  copom: {
    /** Tamanho do movimento que o mercado espera. */
    expectedMoves: [0.005, 0.0075],
    /** Surpresa somada ao esperado: o realizado fica entre 0,25 e 1,00 p.p. */
    surprises: [-0.0025, 0, 0.0025],
    surpriseWeights: [0.25, 0.5, 0.25],
    /**
     * A direção segue o que a curva precifica: quanto mais a taxa pré passa
     * da Selic + prêmio de prazo, mais provável é uma alta.
     */
    termPremium: 0.003,
    /** Probabilidade de alta = 0,5 + 25 × (pré − Selic − prêmio), limitada a [0,1; 0,9]. */
    directionSlope: 25,
    minHikeProbability: 0.1,
    maxHikeProbability: 0.9,
  },
  ipca: {
    /** Ruído em torno da inflação mensal implícita na expectativa de 12 meses. */
    expectedNoise: 0.001,
    surpriseMin: 0.0005,
    surpriseMax: 0.003,
    step: 0.0001,
  },
  fx: {
    moveMin: 0.01,
    moveMax: 0.04,
    step: 0.001,
  },
} as const;

export const EVENT_KINDS: readonly EventKind[] = [
  'selicCut',
  'selicHike',
  'ipcaAbove',
  'ipcaBelow',
  'usdUp',
  'usdDown',
];

export const EVENT_LABELS: Readonly<Record<EventKind, string>> = {
  selicCut: 'Corte da Selic',
  selicHike: 'Alta da Selic',
  ipcaAbove: 'IPCA acima do esperado',
  ipcaBelow: 'IPCA abaixo do esperado',
  usdUp: 'Alta do dólar',
  usdDown: 'Queda do dólar',
};

export const FAMILY_OF: Readonly<Record<EventKind, EventFamily>> = {
  selicCut: 'copom',
  selicHike: 'copom',
  ipcaAbove: 'ipca',
  ipcaBelow: 'ipca',
  usdUp: 'fx',
  usdDown: 'fx',
};

export const FAMILY_TAGS: Readonly<Record<EventFamily, string>> = {
  copom: 'COPOM',
  ipca: 'IPCA',
  fx: 'CÂMBIO',
};
