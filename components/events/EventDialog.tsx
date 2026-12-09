'use client';

import { useEffect, useId, useRef, type MouseEvent, type SyntheticEvent } from 'react';
import { describeDraw, FAMILY_TAGS, PORTFOLIOS, type MarketEvent } from '@/lib/engine';
import { formatBRLChange, formatReturn } from '@/lib/format';
import { cx, tone } from '@/lib/ui';
import { EventArt } from './art/EventArt';
import styles from './EventDialog.module.css';

/** Como a pessoa saiu do aviso: seguindo a simulação ou indo ler a conta. */
export type EventDialogExit = 'continue' | 'explain';

interface EventDialogProps {
  event: MarketEvent;
  onExit: (exit: EventDialogExit) => void;
}

/**
 * Aviso de evento, em destaque sobre a página. Enquanto ele está aberto, a
 * simulação fica parada. Usa <dialog> modal: o navegador cuida do foco, do
 * Esc e de deixar o resto da página inerte.
 */
export function EventDialog({ event, onExit }: EventDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const headlineId = useId();
  const draw = describeDraw(event);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    continueRef.current?.focus();
  }, []);

  // Todo fechamento passa por aqui: botões (form method="dialog"), Esc e clique fora.
  const handleClose = (e: SyntheticEvent<HTMLDialogElement>) => {
    onExit(e.currentTarget.returnValue === 'explain' ? 'explain' : 'continue');
  };

  // O <dialog> não tem margem interna: um clique nele mesmo só pode ter sido no fundo.
  const handleBackdropClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) e.currentTarget.close('continue');
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={headlineId}
      onClose={handleClose}
      onClick={handleBackdropClick}
    >
      <div className={styles.sheet}>
        <div className={styles.top}>
          <p className={styles.kicker}>
            <span className="num">D+{event.day}</span>
            <span className={styles.tag}>{FAMILY_TAGS[event.family]}</span>
            {event.manual && <span className={styles.manual}>disparado manualmente</span>}
          </p>
          <p className={styles.status}>Simulação pausada</p>
        </div>

        <figure className={styles.figure}>
          <EventArt event={event} />
        </figure>

        <h2 id={headlineId} className={styles.headline}>
          {event.headline}
        </h2>

        <dl className={styles.draw}>
          <div>
            <dt className="label">Esperado</dt>
            <dd className="num">{draw.expected}</dd>
          </div>
          <div>
            <dt className="label">Realizado</dt>
            <dd className="num">{draw.realized}</dd>
          </div>
          <div>
            <dt className="label">Surpresa</dt>
            <dd className={cx('num', styles.strong)}>{draw.surprise}</dd>
          </div>
        </dl>

        <section className={styles.impacts} aria-labelledby={`${headlineId}-carteiras`}>
          <h3 id={`${headlineId}-carteiras`} className="label">
            Efeito do evento nas carteiras
          </h3>
          <ul className={styles.impactList}>
            {event.portfolioImpacts.map((impact) => {
              const definition = PORTFOLIOS.find((p) => p.id === impact.portfolio);
              return (
                <li key={impact.portfolio} className={styles.impact}>
                  <span className={styles.portfolio}>
                    <span
                      className={styles.key}
                      style={{ background: `var(--series-${impact.portfolio})` }}
                      aria-hidden
                    />
                    {definition?.name}
                  </span>
                  <span className={cx('num', styles.return, tone(impact.eventReturn))}>
                    {formatReturn(impact.eventReturn)}
                  </span>
                  <span className={cx('num', styles.pnl)}>{formatBRLChange(impact.eventPnl)}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <form method="dialog" className={styles.actions}>
          <button type="submit" value="explain" className={styles.button}>
            Ver a conta
          </button>
          <button type="submit" value="continue" className={cx(styles.button, styles.primary)} ref={continueRef}>
            Continuar simulação
          </button>
        </form>
      </div>
    </dialog>
  );
}
