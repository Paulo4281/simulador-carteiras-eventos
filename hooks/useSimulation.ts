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
 */
export function useSimulation(initialSeed: number) {
  const [state, dispatch] = useReducer(reducer, initialSeed, createInitialState);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => dispatch({ type: 'tick' }), TICK_MS);
    return () => window.clearInterval(id);
  }, [playing]);

  const trigger = useCallback((kind: EventKind | 'random') => dispatch({ type: 'trigger', kind }), []);
  const reset = useCallback((seed: number) => dispatch({ type: 'reset', seed: normalizeSeed(seed) }), []);
  const togglePlaying = useCallback(() => setPlaying((p) => !p), []);

  return { state, playing, togglePlaying, trigger, reset };
}
