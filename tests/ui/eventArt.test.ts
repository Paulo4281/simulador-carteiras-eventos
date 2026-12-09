import { describe, expect, it } from 'vitest';
import { EVENT_RANGES } from '../../lib/engine/config';
import {
  ART,
  BALLOON,
  balloonLayout,
  copomLayout,
  dollarLayout,
  LABEL_GAP,
  NOTE,
  spreadLabels,
} from '../../lib/eventArt';

const { expectedMoves, surprises } = EVENT_RANGES.copom;

describe('copomLayout', () => {
  it('mantém todos os níveis dentro do quadro e acima do chão', () => {
    for (const kind of ['selicCut', 'selicHike'] as const) {
      const direction = kind === 'selicCut' ? -1 : 1;
      for (const move of expectedMoves) {
        for (const surprise of surprises) {
          const expected = direction * move;
          const layout = copomLayout(kind, expected, expected + surprise);
          for (const y of [layout.before, layout.expected, layout.realized]) {
            expect(y).toBeGreaterThan(20);
            expect(y).toBeLessThan(ART.ground - 40);
          }
        }
      }
    }
  });

  it('desenha o corte para baixo e a alta para cima, na mesma escala', () => {
    const cut = copomLayout('selicCut', -0.0075, -0.005);
    expect(cut.realized - cut.before).toBeCloseTo(35);
    expect(cut.expected - cut.before).toBeCloseTo(52.5);

    const hike = copomLayout('selicHike', 0.005, 0.0075);
    expect(hike.before - hike.realized).toBeCloseTo(52.5);
  });
});

describe('balloonLayout', () => {
  it('dá ao maior valor o tamanho máximo e mantém a proporção do outro', () => {
    const { expected, realized } = balloonLayout(0.004, 0.006);
    expect(realized.ry).toBeCloseTo(BALLOON.maxRadius);
    expect(expected.ry).toBeCloseTo((BALLOON.maxRadius * 2) / 3);
    expect(realized.top).toBeLessThan(expected.top);
  });

  it('cabe no quadro, inclusive com deflação', () => {
    for (const [e, r] of [
      [0.004, 0.007],
      [0.004, -0.001],
      [-0.0005, 0.0015],
    ] as const) {
      const layout = balloonLayout(e, r);
      for (const shape of [layout.expected, layout.realized]) {
        expect(shape.top).toBeGreaterThanOrEqual(10);
        expect(shape.ry).toBeGreaterThanOrEqual(BALLOON.minRadius);
        expect(shape.cy + shape.ry).toBeCloseTo(BALLOON.knotY);
      }
    }
  });
});

describe('dollarLayout', () => {
  it('sobe na alta, desce na queda e não deixa a cédula sair do quadro', () => {
    for (const move of [EVENT_RANGES.fx.moveMin, EVENT_RANGES.fx.moveMax, 0.08]) {
      const up = dollarLayout(move);
      const down = dollarLayout(-move);
      expect(up.realized).toBeLessThan(up.before);
      expect(down.realized).toBeGreaterThan(down.before);
      expect(up.realized - NOTE.height / 2).toBeGreaterThanOrEqual(0);
      expect(down.realized + NOTE.height / 2).toBeLessThanOrEqual(ART.ground);
    }
  });
});

describe('spreadLabels', () => {
  it('não mexe em rótulos já afastados', () => {
    expect(spreadLabels(40, 80)).toEqual([40, 80]);
  });

  it('afasta rótulos próximos mantendo a ordem e o ponto médio', () => {
    const [a, b] = spreadLabels(100, 104);
    expect(b - a).toBeCloseTo(LABEL_GAP);
    expect((a + b) / 2).toBeCloseTo(102);

    const [c, d] = spreadLabels(104, 100);
    expect(c - d).toBeCloseTo(LABEL_GAP);
  });
});
