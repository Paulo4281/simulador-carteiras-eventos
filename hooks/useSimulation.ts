'use client';

import { useCallback, useEffect, useReducer, useState } from 'react';
import { APP_CONFIG } from '@/config/app';
import {
  createInitialState,
  normalizeSeed,
  SIMULATION,
  step,
  type EventKind,
  type SimState,
} from '@/lib/engine';

type Action =
  | { type: 'tick' }
  | { type: 'trigger'; kind: EventKind | 'random' }
  | { type: 'reset'; seed: number };

function reducer(state: SimState, action: Action): SimState {
  switch (action.type) {
    case 'tick':
      return step(state);
    case 'trigger':
      return step(state, { forceEvent: action.kind });
    case 'reset':
      return createInitialState(action.seed);
  }
}

/** Intervalo entre ticks: um evento a cada APP_CONFIG.eventIntervalSeconds. */
const TICK_MS = (APP_CONFIG.eventIntervalSeconds * 1000) / SIMULATION.daysBetweenEvents;

/**
 * Liga o motor (funções puras) ao relógio do navegador. O motor avança um dia
 * útil por tick; com 5 dias entre eventos e 15 s por evento, há um tick a
 * cada 3 s.
 *
 * `held` segura o relógio sem mudar o estado de reprodução (por exemplo, com o
 * aviso de evento aberto): quando volta a false, a simulação segue se estava
 * rodando.
 */
export function useSimulation(initialSeed: number, held = false) {
  const [state, dispatch] = useReducer(reducer, initialSeed, createInitialState);
  const [playing, setPlaying] = useState(true);
  const running = playing && !held;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => dispatch({ type: 'tick' }), TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  const trigger = useCallback((kind: EventKind | 'random') => dispatch({ type: 'trigger', kind }), []);
  const reset = useCallback((seed: number) => dispatch({ type: 'reset', seed: normalizeSeed(seed) }), []);
  const togglePlaying = useCallback(() => setPlaying((p) => !p), []);
  const pause = useCallback(() => setPlaying(false), []);

  return { state, playing, togglePlaying, pause, trigger, reset };
}
