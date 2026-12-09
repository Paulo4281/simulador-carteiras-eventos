import type { CSSProperties } from 'react';
import type { MarketEvent } from '@/lib/engine';
import { dollarLayout, NOTE } from '@/lib/eventArt';
import { formatNumber, formatReturn } from '@/lib/format';
import { cx } from '@/lib/ui';
import styles from './EventArt.module.css';
import { ArtFrame, at, hatch, LABEL_X, LevelLabel, SurpriseBracket, useArtId } from './parts';

const BRACKET_X = 300;

/**
 * Câmbio. A cédula de dólar sai da cotação anterior (tracejado): na alta,
 * sobe deixando um rastro; na queda, desce rodopiando como uma folha.
 */
export function DollarArt({ event }: { event: MarketEvent }) {
  const id = useArtId();
  const rising = event.kind === 'usdUp';
  const layout = dollarLayout(event.surprise);
  const before = formatNumber(event.expected, 4);
  const realized = formatNumber(event.realized, 4);
  const resultAt = rising ? 1.15 : 1.65;

  const label = rising
    ? `Uma cédula de dólar sobe de R$ ${before} para R$ ${realized}.`
    : `Uma cédula de dólar cai rodopiando de R$ ${before} para R$ ${realized}.`;

  // A cédula é desenhada no ponto final; a animação parte da cotação anterior.
  const from = { '--from': `${layout.before - layout.realized}px` } as CSSProperties;

  return (
    <ArtFrame id={id} label={label}>
      <line x1={LABEL_X + 4} x2={BRACKET_X - 6} y1={layout.before} y2={layout.before} className={styles.expectedLine} />
      <line
        x1={LABEL_X + 4}
        x2={BRACKET_X - 6}
        y1={layout.realized}
        y2={layout.realized}
        className={cx(styles.tick, styles.late)}
        style={at(resultAt)}
      />

      <g transform={`translate(${NOTE.cx} ${layout.realized})`}>
        <g className={rising ? styles.noteRise : styles.noteFall} style={from}>
          {rising && <path d="M-36 38v14M0 38v20M36 38v14" className={cx(styles.thin, styles.trail)} />}
          <Banknote id={id} />
        </g>
      </g>

      <LevelLabel y={layout.before} name="antes" value={before} />
      <LevelLabel y={layout.realized} name="agora" value={realized} className={styles.late} style={at(resultAt)} />

      <SurpriseBracket
        x={BRACKET_X}
        from={layout.before}
        to={layout.realized}
        name="variação"
        value={formatReturn(event.surprise)}
        start={resultAt + 0.1}
      />
    </ArtFrame>
  );
}

/** Cédula de US$ 1 em traço de gravura, centrada na origem. */
function Banknote({ id }: { id: string }) {
  const w = NOTE.width;
  const h = NOTE.height;
  const panel = 20;
  const portrait = { rx: 17, ry: 20 };
  // Faixa livre entre o painel hachurado e o retrato, de cada lado.
  const gapStart = w / 2 - 5 - panel;
  const gapMiddle = (gapStart + portrait.rx) / 2;
  return (
    <g>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={2} className={cx(styles.paper, styles.outline)} />
      <rect x={-w / 2 + 5} y={-h / 2 + 5} width={w - 10} height={h - 10} className={styles.thin} fill="none" />
      {/* Painéis laterais hachurados, com o valor nos medalhões. */}
      <rect x={-w / 2 + 5} y={-h / 2 + 5} width={panel} height={h - 10} fill={hatch(id)} />
      <rect x={w / 2 - 5 - panel} y={-h / 2 + 5} width={panel} height={h - 10} fill={hatch(id)} />
      <Medallion x={-w / 2 + 5 + panel / 2} y={-h / 2 + 15} />
      <Medallion x={w / 2 - 5 - panel / 2} y={h / 2 - 15} />
      {/* Retrato central: o cifrão no lugar do rosto. */}
      <ellipse rx={portrait.rx} ry={portrait.ry} className={cx(styles.paper, styles.outline)} />
      <ellipse rx={portrait.rx - 3.5} ry={portrait.ry - 3.5} className={styles.thin} fill="none" />
      <text dy="0.35em" textAnchor="middle" className={styles.noteSign}>
        $
      </text>
      {/* À esquerda do retrato, a moeda; à direita, linhas de texto miúdo. */}
      <text x={-gapMiddle} dy="0.35em" textAnchor="middle" className={styles.noteText}>
        US$
      </text>
      <path
        d={`M${gapMiddle - 9} -5h18M${gapMiddle - 9} 0h18M${gapMiddle - 9} 5h12`}
        className={styles.thin}
      />
    </g>
  );
}

function Medallion({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={7} className={cx(styles.paper, styles.thin)} />
      <text x={x} y={y} dy="0.36em" textAnchor="middle" className={styles.noteText}>
        1
      </text>
    </g>
  );
}
