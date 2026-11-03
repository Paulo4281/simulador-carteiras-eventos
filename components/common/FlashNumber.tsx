'use client';

import { useState, type ReactNode } from 'react';
import { cx } from '@/lib/ui';

interface FlashNumberProps {
  /** Quando este valor muda, o número pisca uma vez. */
  watch: unknown;
  children: ReactNode;
  className?: string;
}

/**
 * Destaque breve no número que mudou: a única animação da interface.
 * A chave muda a cada alteração, o que reinicia a animação CSS.
 */
export function FlashNumber({ watch, children, className }: FlashNumberProps) {
  const [previous, setPrevious] = useState(watch);
  const [generation, setGeneration] = useState(0);
  if (!Object.is(watch, previous)) {
    setPrevious(watch);
    setGeneration((g) => g + 1);
  }
  return (
    <span key={generation} className={cx(className, generation > 0 && 'flash')}>
      {children}
    </span>
  );
}
