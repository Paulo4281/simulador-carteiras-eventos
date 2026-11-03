import { ASSETS, type ClassImpact } from '@/lib/engine';
import { formatReturn } from '@/lib/format';
import { cx, tone } from '@/lib/ui';
import { Collapsible } from '../common/Collapsible';
import styles from './Explanation.module.css';

export function ClassImpactTable({ impacts }: { impacts: ClassImpact[] }) {
  return (
    <Collapsible title="Impacto por classe de ativo">
      <table className={cx(styles.table, styles.classTable)}>
        <caption className="visually-hidden">Impacto por classe de ativo</caption>
        <thead>
          <tr>
            <th scope="col">Classe</th>
            <th scope="col" className={styles.right}>
              Impacto
            </th>
            <th scope="col">Conta</th>
            <th scope="col">Por quê</th>
          </tr>
        </thead>
        <tbody>
          {impacts.map((impact) => (
            <tr key={impact.asset}>
              <th scope="row" className={styles.rowHead}>
                {ASSETS[impact.asset].label}
              </th>
              <td className={cx('num', styles.right, styles.impact, tone(impact.totalReturn))}>
                {formatReturn(impact.totalReturn)}
              </td>
              <td className={cx('num', styles.formula)}>{impact.formula}</td>
              <td className={styles.why}>{impact.explanation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Collapsible>
  );
}
