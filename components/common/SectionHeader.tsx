import type { ReactNode } from 'react';
import styles from './Common.module.css';

interface SectionHeaderProps {
  id?: string;
  title: string;
  children?: ReactNode;
}

/** Cabeçalho de seção no estilo de jornal: rótulo em caixa alta e fio fino. */
export function SectionHeader({ id, title, children }: SectionHeaderProps) {
  return (
    <div className={styles.sectionHeader}>
      <h2 id={id} className={styles.sectionTitle}>
        {title}
      </h2>
      {children}
    </div>
  );
}
