import { useId, type CSSProperties, type ReactNode } from 'react';
import { ART } from '@/lib/eventArt';
import { cx } from '@/lib/ui';
import styles from './EventArt.module.css';

/** Coluna onde terminam os rótulos de nível, à esquerda do desenho. */
export const LABEL_X = 104;

/** Momento (em segundos) em que um elemento entra, para as classes .late e .draw. */
export function at(seconds: number): CSSProperties {
  return { '--at': `${seconds}s` } as CSSProperties;
}

/** Prefixo único para os padrões de hachura de cada ilustração. */
export function useArtId(): string {
  return `arte${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

export function hatch(id: string, kind: 'hatch' | 'cross' = 'hatch'): string {
  return `url(#${id}-${kind})`;
}

interface ArtFrameProps {
  id: string;
  label: string;
  children: ReactNode;
}

/** O SVG da ilustração, com as hachuras de gravura que os desenhos usam como sombra. */
export function ArtFrame({ id, label, children }: ArtFrameProps) {
  return (
    <svg viewBox={`0 0 ${ART.width} ${ART.height}`} className={styles.art} role="img" aria-label={label}>
      <defs>
        <pattern id={`${id}-hatch`} width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="4.5" className={styles.hatchLine} />
        </pattern>
        <pattern id={`${id}-cross`} width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V3.5M0 0H3.5" className={styles.hatchLine} />
        </pattern>
      </defs>
      {children}
    </svg>
  );
}

interface LevelLabelProps {
  y: number;
  name: string;
  value: string;
  x?: number;
  className?: string;
  style?: CSSProperties;
}

/** Rótulo de um nível, alinhado à direita da coluna de rótulos: "esperado 9,75%". */
export function LevelLabel({ y, name, value, x = LABEL_X, className, style }: LevelLabelProps) {
  return (
    <text x={x} y={y} dy="0.35em" textAnchor="end" className={cx(styles.level, className)} style={style}>
      <tspan className={styles.levelName}>{name}</tspan>
      <tspan dx="5">{value}</tspan>
    </text>
  );
}

interface SurpriseBracketProps {
  x: number;
  from: number;
  to: number;
  name: string;
  value: string;
  /** Momento em que a chave começa a ser desenhada. */
  start: number;
}

/** Chave vertical entre o esperado e o realizado, com o tamanho da surpresa ao lado. */
export function SurpriseBracket({ x, from, to, name, value, start }: SurpriseBracketProps) {
  const top = Math.min(from, to);
  const bottom = Math.max(from, to);
  const middle = (top + bottom) / 2;
  return (
    <g>
      <path
        d={`M${x - 6} ${top}H${x}V${bottom}H${x - 6}`}
        pathLength={1}
        className={cx(styles.bracket, styles.draw)}
        style={at(start)}
      />
      <text x={x + 8} y={middle} className={cx(styles.level, styles.late)} style={at(start + 0.15)}>
        <tspan x={x + 8} dy="-0.3em" className={styles.levelName}>
          {name}
        </tspan>
        <tspan x={x + 8} dy="1.3em" className={styles.strong}>
          {value}
        </tspan>
      </text>
    </g>
  );
}
