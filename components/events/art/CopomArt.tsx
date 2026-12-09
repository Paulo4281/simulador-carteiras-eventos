import type { CSSProperties } from 'react';
import type { MarketEvent } from '@/lib/engine';
import { ART, copomLayout, spreadLabels } from '@/lib/eventArt';
import { formatPpChange, formatRate } from '@/lib/format';
import { cx } from '@/lib/ui';
import styles from './EventArt.module.css';
import { ArtFrame, at, hatch, LevelLabel, SurpriseBracket, useArtId } from './parts';

const BAR = { x: 150, width: 80 };
const BAR_RIGHT = BAR.x + BAR.width;
const LABEL_X = 138;
const BRACKET_X = 252;
/** Onde a barra é interrompida: o eixo não começa no zero. */
const BREAK_Y = 178;

/**
 * Copom. A barra é a Selic. No corte, uma tesoura tira o pedaço de cima; na
 * alta, um bloco novo cai sobre ela. O tracejado é onde o mercado esperava
 * que a Selic fosse parar.
 */
export function CopomArt({ event }: { event: MarketEvent }) {
  const id = useArtId();
  const cut = event.kind === 'selicCut';
  const layout = copomLayout(cut ? 'selicCut' : 'selicHike', event.expected, event.realized);
  const hasSurprise = Math.abs(event.surprise) > 1e-9;

  const before = formatRate(event.marketBefore.selic);
  const expected = formatRate(event.marketBefore.selic + event.expected);
  const realized = formatRate(event.marketAfter.selic);
  const [expectedLabelY, realizedLabelY] = spreadLabels(layout.expected, layout.realized);

  // Momentos da animação, em segundos: o resultado aparece depois da tesoura ou do bloco.
  const resultAt = cut ? 1.0 : 0.95;
  const bracketAt = cut ? 1.45 : 1.1;

  const label = cut
    ? `Uma tesoura corta a barra da Selic de ${before} para ${realized}. O mercado esperava ${expected}.`
    : `Um bloco cai sobre a barra da Selic, que sobe de ${before} para ${realized}. O mercado esperava ${expected}.`;

  return (
    <ArtFrame id={id} label={label}>
      <line x1={40} x2={360} y1={ART.ground} y2={ART.ground} className={styles.ground} />
      <text x={BAR.x + BAR.width / 2} y={ART.height - 3} textAnchor="middle" className={styles.caption}>
        Selic
      </text>

      {cut ? (
        <CutBar id={id} before={layout.before} realized={layout.realized} />
      ) : (
        <RaisedBar id={id} before={layout.before} realized={layout.realized} />
      )}

      {/* Marcas de nível à esquerda da barra. */}
      <line x1={LABEL_X + 4} x2={BAR.x} y1={layout.before} y2={layout.before} className={styles.tick} />
      <LevelLabel x={LABEL_X} y={layout.before} name="antes" value={before} />

      <line
        x1={LABEL_X + 4}
        x2={BRACKET_X - 6}
        y1={layout.expected}
        y2={layout.expected}
        className={styles.expectedLine}
      />
      {hasSurprise && <LevelLabel x={LABEL_X} y={expectedLabelY} name="esperado" value={expected} />}

      <g className={styles.late} style={at(resultAt)}>
        <line x1={LABEL_X + 4} x2={BAR.x} y1={layout.realized} y2={layout.realized} className={styles.tick} />
        <LevelLabel x={LABEL_X} y={hasSurprise ? realizedLabelY : layout.realized} name="agora" value={realized} />
      </g>

      {hasSurprise ? (
        <SurpriseBracket
          x={BRACKET_X}
          from={layout.expected}
          to={layout.realized}
          name="surpresa"
          value={formatPpChange(event.surprise)}
          start={bracketAt}
        />
      ) : (
        <text
          x={BRACKET_X}
          y={layout.realized}
          dy="0.35em"
          className={cx(styles.level, styles.levelName, styles.late)}
          style={at(bracketAt)}
        >
          sem surpresa
        </text>
      )}

      {cut && <Scissors y={layout.realized} />}
    </ArtFrame>
  );
}

function AxisBreak() {
  return (
    <g>
      <path
        d={`M${BAR.x - 4} ${BREAK_Y + 5}L${BAR_RIGHT + 4} ${BREAK_Y - 3}V${BREAK_Y + 2}L${BAR.x - 4} ${BREAK_Y + 10}Z`}
        className={styles.breakGap}
      />
      <path
        d={`M${BAR.x - 4} ${BREAK_Y + 5}L${BAR_RIGHT + 4} ${BREAK_Y - 3}M${BAR.x - 4} ${BREAK_Y + 10}L${BAR_RIGHT + 4} ${BREAK_Y + 2}`}
        className={styles.thin}
      />
    </g>
  );
}

function HatchedRect({ id, top, bottom, kind }: { id: string; top: number; bottom: number; kind?: 'cross' }) {
  return (
    <>
      <rect x={BAR.x} y={top} width={BAR.width} height={bottom - top} className={styles.paper} />
      <rect x={BAR.x} y={top} width={BAR.width} height={bottom - top} fill={hatch(id, kind)} />
    </>
  );
}

/** Corte: a barra fica no nível novo e o pedaço de cima cai, deixando o contorno. */
function CutBar({ id, before, realized }: { id: string; before: number; realized: number }) {
  return (
    <g>
      <HatchedRect id={id} top={realized} bottom={ART.ground} />
      <path d={`M${BAR.x} ${ART.ground}V${realized}M${BAR_RIGHT} ${realized}V${ART.ground}`} className={styles.outline} />
      <AxisBreak />

      {/* O fio do corte aparece quando a tesoura fecha. */}
      <line x1={BAR.x} x2={BAR_RIGHT} y1={realized} y2={realized} className={cx(styles.outline, styles.late)} style={at(0.72)} />

      <rect
        x={BAR.x}
        y={before}
        width={BAR.width}
        height={realized - before}
        className={cx(styles.ghost, styles.late)}
        style={at(1.45)}
      />

      <g className={styles.fallingPiece}>
        <HatchedRect id={id} top={before} bottom={realized} />
        <path d={`M${BAR.x} ${realized}V${before}H${BAR_RIGHT}V${realized}`} className={styles.outline} />
      </g>
    </g>
  );
}

/** Alta: um bloco com hachura cruzada cai do alto e assenta sobre a barra. */
function RaisedBar({ id, before, realized }: { id: string; before: number; realized: number }) {
  const drop = { '--drop': `${-(realized + 70)}px` } as CSSProperties;
  return (
    <g>
      <HatchedRect id={id} top={before} bottom={ART.ground} />
      <path d={`M${BAR.x} ${ART.ground}V${before}H${BAR_RIGHT}V${ART.ground}`} className={styles.outline} />
      <AxisBreak />

      <g className={styles.droppingBlock} style={drop}>
        <HatchedRect id={id} top={realized} bottom={before} kind="cross" />
        <rect x={BAR.x} y={realized} width={BAR.width} height={before - realized} className={styles.outline} />
      </g>

      {/* Poeira do impacto, dos dois lados da base do bloco. */}
      <g className={styles.puff}>
        <path
          d={`M${BAR.x - 4} ${before - 3}l-11 -6M${BAR.x - 5} ${before + 1}l-13 0M${BAR_RIGHT + 4} ${before - 3}l11 -6M${BAR_RIGHT + 5} ${before + 1}l13 0`}
          className={styles.thin}
        />
      </g>
    </g>
  );
}

/** Tesoura apontada para a esquerda, com o pino no fio do corte. */
function Scissors({ y }: { y: number }) {
  return (
    <g transform={`translate(${BAR_RIGHT + 30} ${y})`}>
      <g className={styles.scissors}>
        <g className={styles.bladeLower}>
          <g transform="scale(1 -1)">
            <Blade />
          </g>
        </g>
        <g className={styles.bladeUpper}>
          <Blade />
        </g>
        <circle r={3.2} className={cx(styles.paper, styles.outline)} />
      </g>
    </g>
  );
}

/** Uma lâmina com o cabo do lado oposto, no sistema da tesoura (pino na origem). */
function Blade() {
  return (
    <g>
      <path d="M8 0L-108 0Q-62 -4 -14 -9.5Q3 -10.5 8 0Z" className={cx(styles.paper, styles.outline)} />
      <path d="M-98 -1.6L-14 -6" className={styles.thin} />
      <path d="M6 1.5Q15 6 22 9.5" className={styles.handle} />
      <ellipse cx={34} cy={13} rx={13} ry={8} className={styles.handle} />
    </g>
  );
}
