import type { ReactNode } from 'react';
import styles from './Collapsible.module.css';

interface CollapsibleProps {
  title: string;
  /** Aberto por padrão. Depois, o próprio navegador guarda o estado do bloco. */
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * Seção que abre e fecha pelo título. Usa <details>/<summary>, que já são
 * acessíveis por teclado e leitor de tela, sem estado no React.
 */
export function Collapsible({ title, defaultOpen = true, children }: CollapsibleProps) {
  return (
    <details className={styles.collapsible} open={defaultOpen}>
      <summary className={styles.summary}>
        <span className={styles.title}>{title}</span>
        <span className={styles.state} aria-hidden />
      </summary>
      <div className={styles.content}>{children}</div>
    </details>
  );
}
