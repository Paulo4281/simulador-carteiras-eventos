'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { APP_CONFIG } from '@/config/app';
import { useSimulation } from '@/hooks/useSimulation';
import { PORTFOLIOS } from '@/lib/engine';
import { DEFAULT_SEED, parseSeed } from '@/lib/ui';
import { PerformanceChart } from './chart/PerformanceChart';
import { Disclaimer } from './common/Disclaimer';
import { SectionHeader } from './common/SectionHeader';
import { Controls } from './controls/Controls';
import styles from './Dashboard.module.css';
import { EventDialog, type EventDialogExit } from './events/EventDialog';
import { EventFeed } from './events/EventFeed';
import { EventExplanation } from './explanation/EventExplanation';
import { IndicatorsBar } from './indicators/IndicatorsBar';
import { Masthead } from './Masthead';
import { PortfolioCard } from './portfolios/PortfolioCard';

export function Dashboard() {
  const searchParams = useSearchParams();
  const initialSeed = parseSeed(searchParams.get('seed')) ?? DEFAULT_SEED;
  const [pauseOnEvent, setPauseOnEvent] = useState<boolean>(APP_CONFIG.pauseOnEvent);
  // Evento aberto no aviso. Enquanto houver um, o relógio da simulação fica parado.
  const [spotlightId, setSpotlightId] = useState<number | null>(null);
  const sim = useSimulation(initialSeed, spotlightId !== null);
  const { state } = sim;
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const latest = state.events.at(-1) ?? null;
  const selected = (selectedId !== null && state.events.find((e) => e.id === selectedId)) || latest;
  const isLatest = selected === latest;

  // Cada evento novo (do relógio ou disparado à mão) abre o aviso.
  const latestId = latest?.id ?? null;
  const [seenId, setSeenId] = useState(latestId);
  if (latestId !== seenId) {
    setSeenId(latestId);
    setSpotlightId(pauseOnEvent ? latestId : null);
  }
  const spotlight = spotlightId !== null ? state.events.find((e) => e.id === spotlightId) : undefined;

  const exitSpotlight = (exit: EventDialogExit) => {
    setSpotlightId(null);
    if (exit !== 'explain') return;
    // Ver a conta: a simulação fica parada para a leitura, no painel do evento.
    sim.pause();
    setSelectedId(null);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById('explicacao-titulo')
      ?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  };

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
        market={state.market}
        onTrigger={(kind) => {
          sim.trigger(kind);
          setSelectedId(null);
        }}
        seed={state.seed}
        onReset={reset}
        pauseOnEvent={pauseOnEvent}
        onPauseOnEventChange={setPauseOnEvent}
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

      {spotlight && <EventDialog key={spotlight.id} event={spotlight} onExit={exitSpotlight} />}
    </div>
  );
}
