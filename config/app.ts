/**
 * Configurações da interface.
 *
 * Mudam só aqui, no código: a tela não oferece controle sobre elas.
 * Os parâmetros do modelo econômico ficam em lib/engine/config.ts.
 */
export const APP_CONFIG = {
  /**
   * Segundos reais entre dois eventos. Muda só o ritmo da simulação, não o
   * resultado: o motor avança um dia útil por tick e há um evento a cada
   * SIMULATION.daysBetweenEvents dias úteis.
   */
  eventIntervalSeconds: 15,

  /**
   * Valor inicial de "Pausar a cada evento": cada evento novo para a simulação
   * e abre em destaque, com ilustração. A barra de controles permite desligar.
   */
  pauseOnEvent: true,

  /** Mostra na barra de controles o intervalo entre eventos (só leitura). */
  showEventInterval: true,

  /** Mostra nos cards quanto a carteira varia com +1 p.p. nos juros e +1% no dólar. */
  showPortfolioSensitivities: false,
} as const;
