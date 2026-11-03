import { ASSETS, ASSET_CLASS_IDS, type Allocation } from '@/lib/engine';
import { formatNumber } from '@/lib/format';
import styles from './Portfolios.module.css';

interface AllocationBarProps {
  weights: Allocation;
}

/** Barra de alocação: um todo dividido em partes, na ordem de risco das classes. */
export function AllocationBar({ weights }: AllocationBarProps) {
  const visible = ASSET_CLASS_IDS.filter((id) => weights[id] > 0.0005);
  const description = visible
    .map((id) => `${ASSETS[id].label} ${formatNumber(weights[id] * 100, 1)}%`)
    .join(', ');

  return (
    <div className={styles.allocation}>
      <div className={styles.bar} role="img" aria-label={`Alocação atual: ${description}`}>
        {visible.map((id) => (
          <span
            key={id}
            className={styles.segment}
            style={{ flexGrow: weights[id], background: `var(--asset-${id})` }}
          />
        ))}
      </div>
      <ul className={styles.legend}>
        {ASSET_CLASS_IDS.map((id) => (
          <li key={id} className={weights[id] > 0.0005 ? undefined : styles.empty}>
            <span className={styles.swatch} style={{ background: `var(--asset-${id})` }} aria-hidden />
            <span className={styles.legendLabel}>{ASSETS[id].shortLabel}</span>
            <span className="num">{formatNumber(weights[id] * 100, 1)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
