import { APP_CONFIG } from '@/config/app';
import {
  currentWeights,
  fxSensitivity,
  rateSensitivity,
  type Allocation,
  type PortfolioDefinition,
  type PortfolioState,
} from '@/lib/engine';
import { formatBRL, formatBRLChange, formatReturn } from '@/lib/format';
import { cx, tone } from '@/lib/ui';
import { FlashNumber } from '../common/FlashNumber';
import { AllocationPie } from './AllocationPie';
import styles from './Portfolios.module.css';

interface PortfolioCardProps {
  definition: PortfolioDefinition;
  portfolio: PortfolioState;
  prices: Allocation;
  /** Muda a cada evento: é o que faz o patrimônio piscar. */
  lastEventId: number | null;
}

export function PortfolioCard({ definition, portfolio, prices, lastEventId }: PortfolioCardProps) {
  const weights = currentWeights(portfolio.units, prices);
  const dayChange = portfolio.value - portfolio.previousValue;
  const dayReturn = portfolio.previousValue === 0 ? 0 : dayChange / portfolio.previousValue;
  const totalChange = portfolio.value - definition.initialValue;
  const totalReturn = totalChange / definition.initialValue;

  return (
    <article className={styles.card} aria-labelledby={`carteira-${definition.id}`}>
      <header className={styles.header}>
        <span className={styles.key} style={{ background: `var(--series-${definition.id})` }} aria-hidden />
        <h3 id={`carteira-${definition.id}`} className={styles.name}>
          {definition.name}
        </h3>
        <span className={styles.client}>{definition.client}</span>
      </header>

      <p className={styles.value}>
        <FlashNumber watch={lastEventId} className="num">
          {formatBRL(portfolio.value)}
        </FlashNumber>
      </p>

      <dl className={styles.stats}>
        <div>
          <dt className="label">Dia</dt>
          <dd className={cx('num', tone(dayReturn))}>
            {formatReturn(dayReturn)} <span className={styles.money}>{formatBRLChange(dayChange)}</span>
          </dd>
        </div>
        <div>
          <dt className="label">Acumulado</dt>
          <dd className={cx('num', tone(totalReturn))}>
            {formatReturn(totalReturn)} <span className={styles.money}>{formatBRLChange(totalChange)}</span>
          </dd>
        </div>
      </dl>

      <AllocationPie weights={weights} />

      {APP_CONFIG.showPortfolioSensitivities && <Sensitivities weights={weights} />}
    </article>
  );
}

function Sensitivities({ weights }: { weights: Allocation }) {
  return (
    <dl className={styles.sensitivities}>
      <div title="Variação aproximada da carteira se todas as taxas subirem 1 p.p.">
        <dt>Juros +1 p.p.</dt>
        <dd className="num">{formatReturn(-rateSensitivity(weights) / 100)}</dd>
      </div>
      <div title="Variação aproximada da carteira se o dólar subir 1%.">
        <dt>Dólar +1%</dt>
        <dd className="num">{formatReturn(fxSensitivity(weights) / 100)}</dd>
      </div>
    </dl>
  );
}
