import { describeDraw, FAMILY_TAGS, type MarketEvent } from '@/lib/engine';
import { cx } from '@/lib/ui';
import { SectionHeader } from '../common/SectionHeader';
import styles from './EventFeed.module.css';

/** O feed mostra os eventos mais recentes; o histórico completo segue no gráfico. */
const MAX_ITEMS = 80;

interface EventFeedProps {
  events: MarketEvent[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export function EventFeed({ events, selectedId, onSelect }: EventFeedProps) {
  const recent = events.slice(-MAX_ITEMS).reverse();
  return (
    <section aria-labelledby="feed-titulo" className={styles.feed}>
      <SectionHeader id="feed-titulo" title="Notícias">
        <span className={cx('num', styles.count)}>{events.length} eventos</span>
      </SectionHeader>
      {recent.length === 0 ? (
        <p className={styles.empty}>Nenhum evento ainda.</p>
      ) : (
        <ol className={styles.list} aria-label="Eventos, do mais recente para o mais antigo">
          {recent.map((event) => (
            <EventFeedItem
              key={event.id}
              event={event}
              selected={event.id === selectedId}
              onSelect={onSelect}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

interface EventFeedItemProps {
  event: MarketEvent;
  selected: boolean;
  onSelect: (id: number) => void;
}

function EventFeedItem({ event, selected, onSelect }: EventFeedItemProps) {
  const draw = describeDraw(event);
  return (
    <li>
      <button
        type="button"
        className={styles.item}
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect(event.id)}
      >
        <span className={styles.meta}>
          <span className="num">D+{event.day}</span>
          <span className={styles.tag}>{FAMILY_TAGS[event.family]}</span>
          {event.manual && <span className={styles.manual}>manual</span>}
        </span>
        <span className={styles.headline}>{event.headline}</span>
        <span className={cx('num', styles.surprise)}>Surpresa {draw.surprise}</span>
      </button>
    </li>
  );
}
