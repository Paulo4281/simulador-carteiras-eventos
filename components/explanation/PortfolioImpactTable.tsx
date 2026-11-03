import { PORTFOLIOS, type PortfolioImpact } from '@/lib/engine';
import { formatBRLChange, formatReturn } from '@/lib/format';
import { cx, tone } from '@/lib/ui';
import { Collapsible } from '../common/Collapsible';
import styles from './Explanation.module.css';

export function PortfolioImpactTable({ impacts }: { impacts: PortfolioImpact[] }) {
  return (
    <Collapsible title="Impacto nas carteiras">
      <table className={cx(styles.table, styles.portfolioTable)}>
        <caption className="visually-hidden">Impacto nas carteiras</caption>
        <thead>
          <tr>
            <th scope="col">Carteira</th>
            <th scope="col" className={styles.right}>
              Evento
            </th>
            <th scope="col" className={styles.right}>
              Em reais
            </th>
            <th scope="col">Leitura</th>
          </tr>
        </thead>
        <tbody>
          {impacts.map((impact) => {
            const definition = PORTFOLIOS.find((p) => p.id === impact.portfolio);
            return (
              <tr key={impact.portfolio}>
                <th scope="row" className={styles.rowHead}>
                  <span
                    className={styles.key}
                    style={{ background: `var(--series-${impact.portfolio})` }}
                    aria-hidden
                  />
                  {definition?.name}
                </th>
                <td className={cx('num', styles.right, styles.impact, tone(impact.eventReturn))}>
                  {formatReturn(impact.eventReturn)}
                </td>
                <td className={cx('num', styles.right)}>{formatBRLChange(impact.eventPnl)}</td>
                <td className={styles.why}>{impact.explanation}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Collapsible>
  );
}
