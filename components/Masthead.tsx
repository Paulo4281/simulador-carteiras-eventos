import { pluralDays } from '@/lib/ui';
import { ThemeToggle } from './common/ThemeToggle';
import styles from './Masthead.module.css';

interface MastheadProps {
  day?: number;
  daysToNextEvent?: number;
}

export function Masthead({ day, daysToNextEvent }: MastheadProps) {
  return (
    <header className={styles.masthead}>
      <div>
        <h1 className={styles.title}>Simulador de Carteiras</h1>
        <p className={styles.subtitle}>Selic, inflação e câmbio: o impacto de cada evento por classe de ativo</p>
      </div>
      <div className={styles.meta}>
        {day !== undefined && daysToNextEvent !== undefined && (
          <p className={styles.clock}>
            <span className="num">D+{day}</span>
            <span className={styles.next}>próximo evento em {pluralDays(daysToNextEvent)}</span>
          </p>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
