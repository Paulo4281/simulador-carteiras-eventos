import type { MarketState } from '@/lib/engine';
import { formatIndex, formatNumber, formatPpChange, formatRate, formatReturn } from '@/lib/format';
import { cx, tone } from '@/lib/ui';
import { FlashNumber } from '../common/FlashNumber';
import styles from './IndicatorsBar.module.css';

interface IndicatorsBarProps {
  market: MarketState;
  /** Indicadores antes do último evento, para mostrar a variação. */
  reference: MarketState | null;
}

interface Indicator {
  key: string;
  label: string;
  hint: string;
  value: number;
  text: string;
  change: number | null;
  changeText: string;
}

function buildIndicators(m: MarketState, ref: MarketState | null): Indicator[] {
  const rate = (key: keyof MarketState, label: string, hint: string): Indicator => ({
    key,
    label,
    hint,
    value: m[key],
    text: formatRate(m[key]),
    change: ref ? m[key] - ref[key] : null,
    changeText: ref ? formatPpChange(m[key] - ref[key]) : '',
  });
  const relative = (key: keyof MarketState, label: string, hint: string, text: string): Indicator => {
    const change = ref ? m[key] / ref[key] - 1 : null;
    return { key, label, hint, value: m[key], text, change, changeText: change === null ? '' : formatReturn(change) };
  };

  return [
    rate('selic', 'Selic', 'meta, a.a.'),
    rate('cdi', 'CDI', 'a.a.'),
    rate('expectedInflation', 'IPCA esperado', '12 meses'),
    rate('nominalRate', 'Taxa pré', 'vértice do prefixado'),
    rate('realRate', 'Juro real', 'vértice do IPCA+'),
    relative('usdBrl', 'Dólar', 'R$ por US$', formatNumber(m.usdBrl, 4)),
    relative('ibovespa', 'Ibovespa', 'simulado, pontos', formatIndex(m.ibovespa)),
  ];
}

export function IndicatorsBar({ market, reference }: IndicatorsBarProps) {
  const indicators = buildIndicators(market, reference);
  return (
    <section aria-label="Indicadores de mercado" className={styles.bar}>
      <dl className={styles.grid}>
        {indicators.map((item) => (
          <div key={item.key} className={styles.cell}>
            <dt>
              <span className="label">{item.label}</span>
              <span className={styles.hint}>{item.hint}</span>
            </dt>
            <dd className={styles.value}>
              <FlashNumber watch={item.value} className="num">
                {item.text}
              </FlashNumber>
            </dd>
            <dd className={cx('num', styles.change, item.change !== null && tone(item.change, 3))}>
              {item.change === null ? '—' : item.changeText}
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles.caption}>Variação: efeito do último evento.</p>
    </section>
  );
}
