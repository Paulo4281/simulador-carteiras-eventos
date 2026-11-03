'use client';

import { useCallback, useEffect, useReducer, useState } from 'react';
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

/** Segundos reais entre dois eventos. Não altera o resultado, só o ritmo. */
export const EVENT_INTERVALS = [5, 10, 20, 30] as const;
export type EventInterval = (typeof EVENT_INTERVALS)[number];

/**
 * Liga o motor (funções puras) ao relógio do navegador. O motor avança um dia
 * útil por tick; com 5 dias entre eventos, um intervalo de 10 s dá um tick a
 * cada 2 s.
 */
export function useSimulation(initialSeed: number) {
  const [state, dispatch] = useReducer(reducer, initialSeed, createInitialState);
  const [playing, setPlaying] = useState(true);
  const [intervalSeconds, setIntervalSeconds] = useState<EventInterval>(10);

  useEffect(() => {
    if (!playing) return;
    const ms = (intervalSeconds * 1000) / SIMULATION.daysBetweenEvents;
    const id = window.setInterval(() => dispatch({ type: 'tick' }), ms);
    return () => window.clearInterval(id);
  }, [playing, intervalSeconds]);

  const trigger = useCallback((kind: EventKind | 'random') => dispatch({ type: 'trigger', kind }), []);
  const reset = useCallback((seed: number) => dispatch({ type: 'reset', seed: normalizeSeed(seed) }), []);
  const togglePlaying = useCallback(() => setPlaying((p) => !p), []);

  return { state, playing, togglePlaying, intervalSeconds, setIntervalSeconds, trigger, reset };
}
