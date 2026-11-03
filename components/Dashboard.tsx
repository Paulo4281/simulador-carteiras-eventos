'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useSimulation } from '@/hooks/useSimulation';
import { PORTFOLIOS } from '@/lib/engine';
import { DEFAULT_SEED, parseSeed } from '@/lib/ui';
import { PerformanceChart } from './chart/PerformanceChart';
import { Disclaimer } from './common/Disclaimer';
import { SectionHeader } from './common/SectionHeader';
import { Controls } from './controls/Controls';
import styles from './Dashboard.module.css';
import { EventFeed } from './events/EventFeed';
import { EventExplanation } from './explanation/EventExplanation';
import { IndicatorsBar } from './indicators/IndicatorsBar';
import { Masthead } from './Masthead';
import { PortfolioCard } from './portfolios/PortfolioCard';

export function Dashboard() {
  const searchParams = useSearchParams();
  const initialSeed = parseSeed(searchParams.get('seed')) ?? DEFAULT_SEED;
  const sim = useSimulation(initialSeed);
  const { state } = sim;
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const latest = state.events.at(-1) ?? null;
  const selected = (selectedId !== null && state.events.find((e) => e.id === selectedId)) || latest;
  const isLatest = selected === latest;

  const reset = (seed: number) => {
    sim.reset(seed);
    setSelectedId(null);
    window.history.replaceState(null, '', `?seed=${seed}`);
  };

  return (
    <div className={styles.page}>
      <Masthead day={state.day} daysToNextEvent={state.daysToNextEvent} />
      <IndicatorsBar market={state.market} reference={latest?.marketBefore ?? null} />
      <Controls
        playing={sim.playing}
        onTogglePlaying={sim.togglePlaying}
        intervalSeconds={sim.intervalSeconds}
        onIntervalChange={sim.setIntervalSeconds}
        market={state.market}
        onTrigger={(kind) => {
          sim.trigger(kind);
          setSelectedId(null);
        }}
        seed={state.seed}
        onReset={reset}
      />

      <div className={styles.layout}>
        <main className={styles.main}>
          <section aria-labelledby="carteiras-titulo">
            <SectionHeader id="carteiras-titulo" title="Carteiras">
              <span className={styles.note}>Sem rebalanceamento: os pesos mudam com os preços.</span>
            </SectionHeader>
            <div className={styles.portfolios}>
              {PORTFOLIOS.map((definition, i) => (
                <PortfolioCard
                  key={definition.id}
                  definition={definition}
                  portfolio={state.portfolios[i]!}
                  prices={state.prices}
                  lastEventId={latest?.id ?? null}
                />
              ))}
            </div>
          </section>

          <EventExplanation
            event={selected}
            isLatest={isLatest}
            onShowLatest={() => setSelectedId(null)}
            daysToNextEvent={state.daysToNextEvent}
          />

          <PerformanceChart history={state.history} events={state.events} />
        </main>

        <aside className={styles.sidebar}>
          <EventFeed
            events={state.events}
            selectedId={selected?.id ?? null}
            onSelect={(id) => setSelectedId(id === latest?.id ? null : id)}
          />
        </aside>
      </div>

      <Disclaimer />
    </div>
  );
}
