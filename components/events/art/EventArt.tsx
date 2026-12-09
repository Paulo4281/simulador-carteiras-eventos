import type { MarketEvent } from '@/lib/engine';
import { CopomArt } from './CopomArt';
import { DollarArt } from './DollarArt';
import { InflationArt } from './InflationArt';

/**
 * Ilustração animada do evento. Cada uma conta o mesmo enredo: o tracejado é
 * o que o mercado esperava, o desenho termina no que aconteceu e a chave
 * mede a surpresa. Com movimento reduzido, mostra só o quadro final.
 */
export function EventArt({ event }: { event: MarketEvent }) {
  switch (event.family) {
    case 'copom':
      return <CopomArt event={event} />;
    case 'ipca':
      return <InflationArt event={event} />;
    case 'fx':
      return <DollarArt event={event} />;
  }
}
