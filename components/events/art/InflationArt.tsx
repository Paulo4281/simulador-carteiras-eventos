import type { CSSProperties } from 'react';
import type { MarketEvent } from '@/lib/engine';
import { ART, BALLOON, balloonLayout, spreadLabels, type BalloonShape } from '@/lib/eventArt';
import { formatNumber, formatPpChange } from '@/lib/format';
import { cx } from '@/lib/ui';
import styles from './EventArt.module.css';
import { ArtFrame, at, hatch, LABEL_X, LevelLabel, SurpriseBracket, useArtId } from './parts';

const BRACKET_X = 300;
const { cx: CX, knotY: KNOT_Y } = BALLOON;

function monthly(value: number): string {
  return `${formatNumber(value * 100)}%`;
}

/**
 * IPCA. Inflação é o balão enchendo. O contorno tracejado é o tamanho que o
 * mercado esperava; acima do esperado, o balão passa do contorno e fica
 * tenso; abaixo, para antes dele.
 */
export function InflationArt({ event }: { event: MarketEvent }) {
  const id = useArtId();
  const layout = balloonLayout(event.expected, event.realized);
  const above = event.kind === 'ipcaAbove';
  const deflation = event.realized < 0;
  const [expectedLabelY, realizedLabelY] = spreadLabels(layout.expected.top, layout.realized.top);

  const expected = monthly(event.expected);
  const realized = monthly(event.realized);
  const label = deflation
    ? `Um balão quase vazio: o IPCA do mês foi de ${realized}, deflação. O contorno tracejado marca os ${expected} esperados.`
    : `Um balão enche até ${realized}, o IPCA do mês. O contorno tracejado marca os ${expected} esperados.`;

  const origin = { transformOrigin: `${CX}px ${KNOT_Y}px` } as CSSProperties;

  return (
    <ArtFrame id={id} label={label}>
      <line x1={40} x2={360} y1={ART.ground} y2={ART.ground} className={styles.ground} />

      {/* Linhas de nível: do rótulo até a chave, passando pelo topo de cada balão. */}
      <line x1={LABEL_X + 4} x2={BRACKET_X - 6} y1={layout.expected.top} y2={layout.expected.top} className={styles.tick} />
      <line
        x1={LABEL_X + 4}
        x2={BRACKET_X - 6}
        y1={layout.realized.top}
        y2={layout.realized.top}
        className={cx(styles.tick, styles.late)}
        style={at(1.3)}
      />

      {/* Barbante e peso. */}
      <path d={`M${CX} ${KNOT_Y + 6}C${CX - 7} ${KNOT_Y + 13} ${CX + 6} ${KNOT_Y + 19} ${CX - 2} ${ART.ground - 8}`} className={styles.thin} />
      <rect x={CX - 9} y={ART.ground - 8} width={14} height={8} className={cx(styles.paper, styles.outline)} />
      <rect x={CX - 9} y={ART.ground - 8} width={14} height={8} fill={hatch(id, 'cross')} />

      <g className={above ? styles.inflateOver : styles.inflate} style={origin}>
        <Balloon id={id} shape={layout.realized} />
      </g>

      <ellipse
        cx={CX}
        cy={layout.expected.cy}
        rx={layout.expected.rx}
        ry={layout.expected.ry}
        className={styles.expectedLine}
      />

      {above && <StrainMarks shape={layout.realized} />}

      <LevelLabel y={expectedLabelY} name="esperado" value={expected} />
      <LevelLabel y={realizedLabelY} name="realizado" value={realized} className={styles.late} style={at(1.3)} />

      <SurpriseBracket
        x={BRACKET_X}
        from={layout.expected.top}
        to={layout.realized.top}
        name="surpresa"
        value={formatPpChange(event.surprise)}
        start={1.4}
      />
    </ArtFrame>
  );
}

function Balloon({ id, shape }: { id: string; shape: BalloonShape }) {
  const clip = `${id}-balao`;
  return (
    <g>
      <clipPath id={clip}>
        <ellipse cx={CX} cy={shape.cy} rx={shape.rx} ry={shape.ry} />
      </clipPath>
      <ellipse cx={CX} cy={shape.cy} rx={shape.rx} ry={shape.ry} className={styles.paper} />
      {/* Sombra de gravura: hachura no lado de baixo, à direita; o resto fica claro. */}
      <g clipPath={`url(#${clip})`}>
        <ellipse cx={CX} cy={shape.cy} rx={shape.rx} ry={shape.ry} fill={hatch(id)} />
        <ellipse
          cx={CX - shape.rx * 0.16}
          cy={shape.cy - shape.ry * 0.14}
          rx={shape.rx * 0.9}
          ry={shape.ry * 0.9}
          className={styles.paper}
        />
      </g>
      <ellipse cx={CX} cy={shape.cy} rx={shape.rx} ry={shape.ry} className={styles.outline} />
      <path d={`M${CX - 4} ${KNOT_Y + 6}L${CX + 4} ${KNOT_Y + 6}L${CX} ${KNOT_Y - 1}Z`} className={styles.knot} />
      {shape.ry >= 26 && (
        <text x={CX} y={shape.cy} dy="0.35em" textAnchor="middle" className={styles.balloonText}>
          IPCA
        </text>
      )}
    </g>
  );
}

/** Traços de tensão no alto do balão, quando ele passa do esperado. */
function StrainMarks({ shape }: { shape: BalloonShape }) {
  const marks = [-62, -40, -18].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    const x = CX + shape.rx * Math.cos(angle);
    const y = shape.cy + shape.ry * Math.sin(angle);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    return `M${x + dx * 6} ${y + dy * 6}L${x + dx * 14} ${y + dy * 14}`;
  });
  return <path d={marks.join('')} className={cx(styles.thin, styles.strain)} />;
}
