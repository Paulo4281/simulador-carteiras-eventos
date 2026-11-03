import { describeDraw, FAMILY_TAGS, type MarketEvent } from '@/lib/engine';
import { formatPpChange, formatReturn } from '@/lib/format';
import { cx, pluralDays, tone } from '@/lib/ui';
import { SectionHeader } from '../common/SectionHeader';
import { ClassImpactTable } from './ClassImpactTable';
import styles from './Explanation.module.css';
import { PortfolioImpactTable } from './PortfolioImpactTable';

interface EventExplanationProps {
  event: MarketEvent | null;
  isLatest: boolean;
  onShowLatest: () => void;
  daysToNextEvent: number;
}

export function EventExplanation({ event, isLatest, onShowLatest, daysToNextEvent }: EventExplanationProps) {
  return (
    <section aria-labelledby="explicacao-titulo" className={styles.panel}>
      <SectionHeader id="explicacao-titulo" title={isLatest ? 'Último evento' : 'Evento selecionado'}>
        {!isLatest && (
          <button type="button" className={styles.linkButton} onClick={onShowLatest}>
            Voltar ao último
          </button>
        )}
      </SectionHeader>
      {event ? (
        <EventBody event={event} />
      ) : (
        <p className={styles.placeholder}>
          Nenhum evento ainda. O primeiro sai em {pluralDays(daysToNextEvent)}; se preferir, dispare um agora
          nos controles.
        </p>
      )}
    </section>
  );
}

function EventBody({ event }: { event: MarketEvent }) {
  const draw = describeDraw(event);
  const s = event.shock;
  const curve = [
    ...(event.family === 'copom' ? [{ label: 'Selic', text: formatPpChange(s.selic), value: s.selic }] : []),
    { label: 'Taxa pré', text: formatPpChange(s.nominalRate), value: s.nominalRate },
    { label: 'Juro real', text: formatPpChange(s.realRate), value: s.realRate },
    { label: 'IPCA esperado', text: formatPpChange(s.expectedInflation), value: s.expectedInflation },
    { label: 'Dólar', text: formatReturn(s.usdPct), value: s.usdPct },
  ];

  return (
    <div>
      <p className="visually-hidden" aria-live="polite">
        {event.headline}
      </p>
      <p className={styles.kicker}>
        <span className="num">D+{event.day}</span>
        <span className={styles.tag}>{FAMILY_TAGS[event.family]}</span>
        {event.manual && <span className={styles.manual}>disparado manualmente</span>}
      </p>
      <h3 className={styles.headline}>{event.headline}</h3>

      <div className={styles.draw}>
        <dl className={styles.drawList}>
          <div>
            <dt className="label">Esperado</dt>
            <dd className="num">{draw.expected}</dd>
          </div>
          <div>
            <dt className="label">Realizado</dt>
            <dd className="num">{draw.realized}</dd>
          </div>
          <div className={styles.surpriseCell}>
            <dt className="label">Surpresa</dt>
            <dd className="num">{draw.surprise}</dd>
          </div>
        </dl>
        <p className={styles.measure}>{draw.measure}</p>
      </div>

      <p className={styles.summary}>{event.summary}</p>

      <dl className={styles.curve} aria-label="Efeito nos indicadores">
        {curve.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd className={cx('num', tone(item.value, 3))}>{item.text}</dd>
          </div>
        ))}
      </dl>

      <ClassImpactTable impacts={event.classImpacts} />
      <PortfolioImpactTable impacts={event.portfolioImpacts} />

      <p className={styles.footnote}>
        Impactos causados só pelo evento. O rendimento do dia (carrego) entra no patrimônio, mas fica fora
        destas contas.
      </p>
    </div>
  );
}
