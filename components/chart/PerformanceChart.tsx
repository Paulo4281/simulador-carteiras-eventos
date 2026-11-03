'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { PORTFOLIOS, type HistoryPoint, type MarketEvent, type PortfolioId } from '@/lib/engine';
import { formatNumber, formatReturn } from '@/lib/format';
import { cx } from '@/lib/ui';
import { Collapsible } from '../common/Collapsible';
import styles from './PerformanceChart.module.css';

const HEIGHT = 260;
const MIN_DAYS = 20;
const LABEL_GAP = 15;

type SeriesId = PortfolioId | 'cdi';

interface Series {
  id: SeriesId;
  name: string;
  color: string;
  width: number;
  values: number[];
}

interface PerformanceChartProps {
  history: HistoryPoint[];
  events: MarketEvent[];
}

function buildSeries(history: HistoryPoint[]): Series[] {
  const portfolios: Series[] = PORTFOLIOS.map((definition) => ({
    id: definition.id,
    name: definition.name,
    color: `var(--series-${definition.id})`,
    width: 2,
    values: history.map((h) => h.values[definition.id] / definition.initialValue - 1),
  }));
  return [
    ...portfolios,
    { id: 'cdi', name: 'CDI', color: 'var(--series-cdi)', width: 1.5, values: history.map((h) => h.cdiIndex - 1) },
  ];
}

function niceStep(range: number, ticks: number): number {
  const raw = range / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / magnitude;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return step * magnitude;
}

function decimalsOf(value: number): number {
  for (let d = 0; d < 4; d++) {
    const scaled = value * 10 ** d;
    if (Math.abs(Math.round(scaled) - scaled) < 1e-9) return d;
  }
  return 4;
}

interface Domain {
  min: number;
  max: number;
  ticks: number[];
  digits: number;
}

function yDomain(series: Series[]): Domain {
  let min = 0;
  let max = 0;
  for (const s of series) {
    for (const v of s.values) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (max - min < 0.004) {
    max += 0.002;
    min -= 0.002;
  }
  const step = niceStep(max - min, 4);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e9) / 1e9);
  return { min: lo, max: hi, ticks, digits: decimalsOf(step * 100) };
}

function xTicks(maxDay: number): number[] {
  const step = Math.max(5, Math.ceil(niceStep(maxDay, 5) / 5) * 5);
  const ticks: number[] = [];
  for (let d = 0; d <= maxDay; d += step) ticks.push(d);
  return ticks;
}

/** Espalha os rótulos do fim das linhas para não se sobreporem. */
function spreadLabels(targets: number[], top: number, bottom: number): number[] {
  const order = targets.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const placed = order.map((o) => o.y);
  for (let k = 1; k < placed.length; k++) {
    placed[k] = Math.max(placed[k]!, placed[k - 1]! + LABEL_GAP);
  }
  const overflow = (placed.at(-1) ?? 0) - bottom;
  if (overflow > 0) for (let k = 0; k < placed.length; k++) placed[k]! -= overflow;
  for (let k = 0; k < placed.length; k++) placed[k] = Math.max(placed[k]!, top);
  const result = new Array<number>(targets.length);
  order.forEach((o, k) => (result[o.i] = placed[k]!));
  return result;
}

function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w !== undefined) setWidth(Math.round(w));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export function PerformanceChart({ history, events }: PerformanceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(containerRef);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const series = useMemo(() => buildSeries(history), [history]);
  const domain = useMemo(() => yDomain(series), [series]);
  const eventsByDay = useMemo(() => new Map(events.map((e) => [e.day, e])), [events]);

  const lastIndex = history.length - 1;
  const lastDay = history[lastIndex]?.day ?? 0;
  const maxDay = Math.max(lastDay, MIN_DAYS);
  const compact = width < 560;
  const margin = { top: 12, right: compact ? 12 : 150, bottom: 26, left: 52 };
  const innerW = Math.max(0, width - margin.left - margin.right);
  const innerH = HEIGHT - margin.top - margin.bottom;
  const x = (day: number) => margin.left + (day / maxDay) * innerW;
  const y = (v: number) => margin.top + (1 - (v - domain.min) / (domain.max - domain.min)) * innerH;
  const pct = (v: number) => `${formatNumber(v * 100, domain.digits)}%`;

  const paths = series.map((s) => ({
    ...s,
    d: s.values
      .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(history[i]!.day).toFixed(1)},${y(v).toFixed(1)}`)
      .join(''),
  }));

  const endTargets = series.map((s) => y(s.values[lastIndex] ?? 0));
  const endLabels = spreadLabels(endTargets, margin.top + 4, margin.top + innerH);

  const active = hoverIndex === null ? null : Math.min(Math.max(hoverIndex, 0), lastIndex);
  const activePoint = active === null ? null : history[active];
  const activeEvent = activePoint ? eventsByDay.get(activePoint.day) : undefined;

  const indexFromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const day = Math.round(((e.clientX - rect.left - margin.left) / innerW) * maxDay);
    return Math.min(Math.max(day, 0), lastIndex);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const current = active ?? lastIndex;
    const jumps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 };
    if (e.key in jumps) {
      e.preventDefault();
      setHoverIndex(Math.min(Math.max(current + jumps[e.key]!, 0), lastIndex));
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setHoverIndex(e.key === 'Home' ? 0 : lastIndex);
    } else if (e.key === 'Escape') {
      setHoverIndex(null);
    }
  };

  const tooltipLeft = activePoint ? x(activePoint.day) : 0;
  const flipTooltip = tooltipLeft > width - 220;

  return (
    <section aria-label="Rentabilidade acumulada" className={styles.section}>
      <Collapsible title="Rentabilidade acumulada">
        <div className={styles.toolbar}>
          <ul className={styles.legend}>
            {series.map((s) => (
              <li key={s.id}>
                <svg width="16" height="8" aria-hidden>
                  <line x1="0" x2="16" y1="4" y2="4" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" />
                </svg>
                {s.name}
              </li>
            ))}
            <li className={styles.legendNote}>
              <svg width="8" height="8" aria-hidden>
                <line x1="4" x2="4" y1="1" y2="8" stroke="var(--ink-3)" strokeWidth="1" />
              </svg>
              dia com evento
            </li>
          </ul>
          <button type="button" className={styles.linkButton} onClick={() => setShowTable((v) => !v)}>
            {showTable ? 'Ocultar tabela' : 'Ver em tabela'}
          </button>
        </div>

        <div
          ref={containerRef}
          className={styles.plot}
          tabIndex={0}
          role="group"
          aria-label={`Rentabilidade acumulada de D+0 a D+${lastDay}. ${series
            .map((s) => `${s.name} ${formatReturn(s.values[lastIndex] ?? 0)}`)
            .join(', ')}. Use as setas para percorrer os dias.`}
          onPointerMove={(e) => setHoverIndex(indexFromPointer(e))}
          onPointerLeave={() => setHoverIndex(null)}
          onFocus={() => setHoverIndex(lastIndex)}
          onBlur={() => setHoverIndex(null)}
          onKeyDown={onKeyDown}
        >
          {width > 0 && (
            <svg width={width} height={HEIGHT} className={styles.svg} aria-hidden>
              {domain.ticks.map((t) => (
                <g key={t}>
                  <line
                    x1={margin.left}
                    x2={margin.left + innerW}
                    y1={y(t)}
                    y2={y(t)}
                    className={t === 0 ? styles.zero : styles.grid}
                  />
                  <text x={margin.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className={styles.tick}>
                    {pct(t)}
                  </text>
                </g>
              ))}

              {xTicks(maxDay).map((d) => (
                <text key={d} x={x(d)} y={HEIGHT - 6} textAnchor="middle" className={styles.tick}>
                  D+{d}
                </text>
              ))}

              {events.map((e) => (
                <line
                  key={e.id}
                  x1={x(e.day)}
                  x2={x(e.day)}
                  y1={margin.top + innerH - 5}
                  y2={margin.top + innerH}
                  className={styles.eventTick}
                />
              ))}

              {paths.map((p) => (
                <path
                  key={p.id}
                  d={p.d}
                  fill="none"
                  stroke={p.color}
                  strokeWidth={p.width}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}

              {!compact &&
                series.map((s, i) => {
                  const yEnd = endTargets[i]!;
                  const yLabel = endLabels[i]!;
                  const xEnd = x(lastDay);
                  return (
                    <g key={s.id}>
                      {Math.abs(yLabel - yEnd) > 1 && (
                        <polyline
                          points={`${xEnd + 6},${yEnd} ${xEnd + 12},${yLabel} ${xEnd + 16},${yLabel}`}
                          className={styles.leader}
                        />
                      )}
                      <circle cx={xEnd} cy={yEnd} r={3.5} fill={s.color} className={styles.endDot} />
                      <text x={xEnd + 20} y={yLabel} dy="0.32em" className={styles.endLabel}>
                        <tspan>{s.name}</tspan>
                        <tspan className={styles.endValue} dx="6">
                          {formatReturn(s.values[lastIndex] ?? 0)}
                        </tspan>
                      </text>
                    </g>
                  );
                })}

              {activePoint && (
                <g>
                  <line
                    x1={x(activePoint.day)}
                    x2={x(activePoint.day)}
                    y1={margin.top}
                    y2={margin.top + innerH}
                    className={styles.crosshair}
                  />
                  {series.map((s) => (
                    <circle
                      key={s.id}
                      cx={x(activePoint.day)}
                      cy={y(s.values[active!] ?? 0)}
                      r={4}
                      fill={s.color}
                      className={styles.endDot}
                    />
                  ))}
                </g>
              )}
            </svg>
          )}

          {activePoint && (
            <div
              className={cx(styles.tooltip, flipTooltip && styles.flipped)}
              style={{ left: flipTooltip ? tooltipLeft - 12 : tooltipLeft + 12, top: margin.top }}
            >
              <p className={cx('num', styles.tooltipDay)}>D+{activePoint.day}</p>
              <ul>
                {series.map((s) => (
                  <li key={s.id}>
                    <svg width="12" height="8" aria-hidden>
                      <line x1="0" x2="12" y1="4" y2="4" stroke={s.color} strokeWidth="2" />
                    </svg>
                    <strong className="num">{formatReturn(s.values[active!] ?? 0)}</strong>
                    <span>{s.name}</span>
                  </li>
                ))}
              </ul>
              {activeEvent && <p className={styles.tooltipEvent}>{activeEvent.headline}</p>}
            </div>
          )}
        </div>

        {showTable && <HistoryTable history={history} events={events} />}
      </Collapsible>
    </section>
  );
}

function HistoryTable({ history, events }: PerformanceChartProps) {
  const eventDays = new Set(events.map((e) => e.day));
  const rows = history.filter((h, i) => i === 0 || i === history.length - 1 || eventDays.has(h.day)).reverse();
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className="visually-hidden">Rentabilidade acumulada nos dias com evento</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            {PORTFOLIOS.map((p) => (
              <th key={p.id} scope="col">
                {p.name}
              </th>
            ))}
            <th scope="col">CDI</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.day}>
              <th scope="row" className="num">
                D+{h.day}
              </th>
              {PORTFOLIOS.map((p) => (
                <td key={p.id} className="num">
                  {formatReturn(h.values[p.id] / p.initialValue - 1)}
                </td>
              ))}
              <td className="num">{formatReturn(h.cdiIndex - 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
