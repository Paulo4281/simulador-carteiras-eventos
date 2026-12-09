'use client';

import { useState, type FormEvent } from 'react';
import { APP_CONFIG } from '@/config/app';
import { EVENT_KINDS, EVENT_LABELS, isEventAvailable, type EventKind, type MarketState } from '@/lib/engine';
import { cx, parseSeed } from '@/lib/ui';
import styles from './Controls.module.css';

interface ControlsProps {
  playing: boolean;
  onTogglePlaying: () => void;
  market: MarketState;
  onTrigger: (kind: EventKind | 'random') => void;
  seed: number;
  onReset: (seed: number) => void;
  /** Se cada evento novo para a simulação e abre em destaque. */
  pauseOnEvent: boolean;
  onPauseOnEventChange: (value: boolean) => void;
}

export function Controls({
  playing,
  onTogglePlaying,
  market,
  onTrigger,
  seed,
  onReset,
  pauseOnEvent,
  onPauseOnEventChange,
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

      <label className={styles.check}>
        <input
          type="checkbox"
          checked={pauseOnEvent}
          onChange={(e) => onPauseOnEventChange(e.target.checked)}
        />
        Pausar a cada evento
      </label>

      {APP_CONFIG.showEventInterval && (
        <dl className={styles.group}>
          <dt className={cx('label', styles.groupLabel)}>Intervalo entre eventos</dt>
          <dd className={cx('num', styles.readonly)}>{APP_CONFIG.eventIntervalSeconds} s</dd>
        </dl>
      )}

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
