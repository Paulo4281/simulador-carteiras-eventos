'use client';

import { useState, type FormEvent } from 'react';
import { EVENT_KINDS, EVENT_LABELS, isEventAvailable, type EventKind, type MarketState } from '@/lib/engine';
import { EVENT_INTERVALS, type EventInterval } from '@/hooks/useSimulation';
import { cx, parseSeed } from '@/lib/ui';
import styles from './Controls.module.css';

interface ControlsProps {
  playing: boolean;
  onTogglePlaying: () => void;
  intervalSeconds: EventInterval;
  onIntervalChange: (value: EventInterval) => void;
  market: MarketState;
  onTrigger: (kind: EventKind | 'random') => void;
  seed: number;
  onReset: (seed: number) => void;
}

export function Controls({
  playing,
  onTogglePlaying,
  intervalSeconds,
  onIntervalChange,
  market,
  onTrigger,
  seed,
  onReset,
}: ControlsProps) {
  const [eventChoice, setEventChoice] = useState<EventKind | 'random'>('random');
  const [seedText, setSeedText] = useState(String(seed));
  const [lastSeed, setLastSeed] = useState(seed);
  if (seed !== lastSeed) {
    setLastSeed(seed);
    setSeedText(String(seed));
  }

  const choiceAvailable = eventChoice === 'random' || isEventAvailable(eventChoice, market);

  const submitReset = (e: FormEvent) => {
    e.preventDefault();
    onReset(parseSeed(seedText) ?? seed);
  };

  return (
    <div className={styles.controls} role="group" aria-label="Controles da simulação">
      <button type="button" className={cx(styles.button, styles.primary)} onClick={onTogglePlaying}>
        {playing ? 'Pausar' : 'Continuar'}
      </button>

      <fieldset className={styles.group}>
        <legend className={cx('label', styles.groupLabel)}>Intervalo entre eventos</legend>
        <div className={styles.segmented}>
          {EVENT_INTERVALS.map((value) => (
            <button
              key={value}
              type="button"
              className={styles.segment}
              aria-pressed={intervalSeconds === value}
              onClick={() => onIntervalChange(value)}
            >
              <span className="num">{value} s</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className={styles.group}>
        <label htmlFor="evento-manual" className={cx('label', styles.groupLabel)}>
          Disparar evento
        </label>
        <div className={styles.inline}>
          <select
            id="evento-manual"
            className={styles.select}
            value={eventChoice}
            onChange={(e) => setEventChoice(e.target.value as EventKind | 'random')}
          >
            <option value="random">Aleatório</option>
            {EVENT_KINDS.map((kind) => (
              <option key={kind} value={kind} disabled={!isEventAvailable(kind, market)}>
                {EVENT_LABELS[kind]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={styles.button}
            disabled={!choiceAvailable}
            onClick={() => onTrigger(eventChoice)}
          >
            Disparar
          </button>
        </div>
      </div>

      <form className={styles.group} onSubmit={submitReset}>
        <label htmlFor="seed" className={cx('label', styles.groupLabel)}>
          Seed
        </label>
        <div className={styles.inline}>
          <input
            id="seed"
            className={cx('num', styles.input)}
            inputMode="numeric"
            pattern="[0-9]*"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value)}
            aria-describedby="seed-ajuda"
          />
          <button type="submit" className={styles.button}>
            Reiniciar
          </button>
        </div>
        <span id="seed-ajuda" className="visually-hidden">
          A mesma seed reproduz a mesma sequência de eventos.
        </span>
      </form>
    </div>
  );
}
