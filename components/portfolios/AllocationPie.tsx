import { ASSETS, ASSET_CLASS_IDS, type Allocation, type AssetClassId } from '@/lib/engine';
import { formatNumber } from '@/lib/format';
import styles from './Portfolios.module.css';

/** Pesos abaixo disso (0,05%) não ganham fatia nem linha na legenda. */
const MIN_WEIGHT = 0.0005;
const CENTER = 50;
const RADIUS = 49;

interface Slice {
  id: AssetClassId;
  weight: number;
  path: string;
}

function point(angle: number): string {
  const x = CENTER + RADIUS * Math.sin(angle);
  const y = CENTER - RADIUS * Math.cos(angle);
  return `${x.toFixed(3)},${y.toFixed(3)}`;
}

/** Fatias a partir das 12 h, no sentido horário, na ordem das classes (do pós ao exterior). */
function buildSlices(weights: Allocation): Slice[] {
  const visible = ASSET_CLASS_IDS.filter((id) => weights[id] >= MIN_WEIGHT);
  const total = visible.reduce((sum, id) => sum + weights[id], 0);
  let start = 0;
  return visible.map((id) => {
    const sweep = (weights[id] / total) * 2 * Math.PI;
    const end = start + sweep;
    const largeArc = sweep > Math.PI ? 1 : 0;
    const path =
      sweep >= 2 * Math.PI - 1e-6
        ? `M${CENTER},${CENTER - RADIUS}A${RADIUS},${RADIUS} 0 1 1 ${CENTER - 0.001},${CENTER - RADIUS}Z`
        : `M${CENTER},${CENTER}L${point(start)}A${RADIUS},${RADIUS} 0 ${largeArc} 1 ${point(end)}Z`;
    start = end;
    return { id, weight: weights[id], path };
  });
}

function percent(weight: number): string {
  return `${formatNumber(weight * 100, 1)}%`;
}

export function AllocationPie({ weights }: { weights: Allocation }) {
  const slices = buildSlices(weights);
  const description = slices.map((s) => `${ASSETS[s.id].label} ${percent(s.weight)}`).join(', ');

  return (
    <div className={styles.allocation}>
      <svg viewBox="0 0 100 100" className={styles.pie} role="img" aria-label={`Alocação atual: ${description}`}>
        {slices.map((slice) => (
          <path key={slice.id} d={slice.path} fill={`var(--asset-${slice.id})`} className={styles.slice}>
            <title>{`${ASSETS[slice.id].label}: ${percent(slice.weight)}`}</title>
          </path>
        ))}
      </svg>
      <ul className={styles.legend} aria-hidden>
        {slices.map((slice) => (
          <li key={slice.id}>
            <span className={styles.swatch} style={{ background: `var(--asset-${slice.id})` }} />
            <span className={styles.legendLabel}>{ASSETS[slice.id].shortLabel}</span>
            <span className="num">{percent(slice.weight)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
