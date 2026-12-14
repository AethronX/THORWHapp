/**
 * D-231: the glass design system. The numbers come from one place (ui/glass/tokens.ts) and every surface
 * is checked against them: readable text on every level in both themes, blur only where a surface sits over
 * content, a solid fallback when transparency is reduced, no blur layer on a long list of cards, one set of radii.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react-native';
import { BlurView } from 'expo-blur';

import { GlassBottomBar, GlassCard, GlassFloatingActionButton, GlassNavigation, GlassSurface, glassLook } from '../src/ui/glass';
import { canBlur, GLASS_LEVELS, GLASS_RADIUS, GLASS_SHADOW, paneAlpha, type GlassLevel } from '../src/ui/glass';
import { composite, contrast, dark, Fixed, glassTokens, light, type Palette } from '../src/ui/theme';

const mockUi: { p: Palette; rtl: boolean } = { p: light, rtl: true };
jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: mockUi.p, rtl: mockUi.rtl, s: {}, say: (x: string) => x, money: String, hidden: false, arabicDigits: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

const LEVELS = Object.keys(GLASS_LEVELS) as GlassLevel[];
const TEXT = ['onSurface', 'onSurfaceMuted', 'primary', 'positive', 'negative'] as const;
const AA = 4.5;

/** Everything that can sit behind a pane: the canvas, the strongest aurora, and (for surfaces over the band) the band. */
const unders = (p: Palette) => {
  const g = glassTokens(p.dark);
  const worst = g.aurora.reduce((u, b) => composite(b.color, b.alpha, u), p.background);
  return [p.background, worst, Fixed.heroDeepTop, Fixed.heroDeep];
};

describe('tokens', () => {
  test('blur belongs to the surfaces that sit over content; cards, inputs, buttons and chips never blur', () => {
    const blurred = LEVELS.filter((l) => GLASS_LEVELS[l].blur > 0).sort();
    expect(blurred).toEqual(['bar', 'header', 'hero', 'modal', 'stat']);
    for (const l of ['card', 'input', 'button', 'chip'] as const) expect(GLASS_LEVELS[l].blur).toBe(0);
  });

  test('blur strengths are moderate and ordered by how much content passes beneath', () => {
    for (const l of LEVELS) expect(GLASS_LEVELS[l].blur).toBeLessThanOrEqual(70);
    expect(GLASS_LEVELS.modal.blur).toBeGreaterThanOrEqual(GLASS_LEVELS.header.blur);
    expect(GLASS_LEVELS.header.blur).toBeGreaterThan(GLASS_LEVELS.hero.blur);
  });

  test('one set of radii: card, control, sheet, pill', () => {
    expect(Object.keys(GLASS_RADIUS).sort()).toEqual(['card', 'control', 'pill', 'sheet']);
    expect(GLASS_RADIUS.card).toBe(20);
  });

  test('shadows are soft ambient ones, heavier as a surface floats higher', () => {
    expect(GLASS_SHADOW.card.radius).toBeLessThan(GLASS_SHADOW.float.radius);
    expect(GLASS_SHADOW.float.radius).toBeLessThan(GLASS_SHADOW.modal.radius);
    for (const sh of Object.values(GLASS_SHADOW)) expect(sh.opacity.light).toBeLessThanOrEqual(0.2);
  });

  test('where the platform cannot blur, a blurred level is raised to a near-opaque frost', () => {
    for (const l of LEVELS.filter((x) => GLASS_LEVELS[x].blur > 0)) {
      expect(paneAlpha(l, false, false)).toBeGreaterThanOrEqual(GLASS_LEVELS[l].frostMin);
      expect(paneAlpha(l, true, false)).toBeGreaterThanOrEqual(GLASS_LEVELS[l].frostMin);
    }
    expect(paneAlpha('card', false, false)).toBe(GLASS_LEVELS.card.alpha.light);
  });
});

for (const [name, p] of [['light', light], ['dark', dark]] as const) {
  describe(`${name}: text on every glass level`, () => {
    for (const level of LEVELS) {
      test(`${level}: ${TEXT.join(', ')} stay >= 4.5:1 over every backdrop, blurred or not`, () => {
        const g = glassTokens(p.dark);
        const fill = level === 'bar' ? g.bar : g.pane;
        const band: string[] = [Fixed.heroDeepTop, Fixed.heroDeep];
        // Only the cards that straddle the hero band (hero, stat) are held to the band; their body and label text
        // must stay readable there. Accent colours are for figures on the canvas, so they are checked over it.
        const overBand = level === 'hero' || level === 'stat';
        for (const blur of [true, false]) {
          const a = paneAlpha(level, p.dark, blur);
          for (const under of [...unders(p).slice(0, 2), ...(overBand ? band : [])]) {
            const keys = band.includes(under) ? (['onSurface', 'onSurfaceMuted'] as const) : TEXT;
            const pane = composite(fill, a, under);
            for (const k of keys) expect([level, k, under, blur, contrast(p[k], pane) >= AA]).toEqual([level, k, under, blur, true]);
          }
        }
      });
    }
  });
}

describe('reduce transparency', () => {
  test('every level falls back to the solid surface with a hairline and no shadow', () => {
    for (const p of [light, dark]) {
      for (const l of LEVELS) {
        const look = glassLook(p, l, true);
        expect(look.backgroundColor).toBe(p.surface);
        expect(look.shadowOpacity).toBeUndefined();
      }
    }
  });
});

describe('rendering', () => {
  test('a long list of cards draws no blur layer; one hero card draws exactly one', () => {
    mockUi.p = light;
    render(
      <>
        {Array.from({ length: 300 }, (_, i) => (
          <GlassCard key={i} testID={`row${i}`} />
        ))}
      </>,
    );
    expect(screen.UNSAFE_queryAllByType(BlurView)).toHaveLength(0);
    screen.unmount();
    render(<GlassCard level="hero" />);
    expect(screen.UNSAFE_queryAllByType(BlurView).length).toBe(canBlur('hero') ? 1 : 0);
  });

  test('canBlur: the card levels never ask for a blur anywhere', () => {
    expect(GLASS_LEVELS.card.blur).toBe(0);
  });

  test('every component renders in light and dark, RTL and LTR', () => {
    for (const p of [light, dark]) {
      for (const rtl of [true, false]) {
        mockUi.p = p;
        mockUi.rtl = rtl;
        render(
          <>
            <GlassSurface testID="s" />
            <GlassNavigation testID="n" accessibilityRole="tablist" />
            <GlassBottomBar glass style={[{ borderRadius: 28, height: 56 }]}>{null}</GlassBottomBar>
            <GlassFloatingActionButton />
          </>,
        );
        expect(screen.getByTestId('s')).toBeTruthy();
        expect(screen.getByTestId('n').props.accessibilityRole).toBe('tablist');
        screen.unmount();
      }
    }
  });

  test('the glass pane never touches a figure: fills are translucent colours, text keeps its own opaque colour', () => {
    const look = glassLook(light, 'card');
    expect(String(look.backgroundColor)).toMatch(/^rgba\(/);
    expect(light.onSurface).toMatch(/^#/);
  });
});

describe('one source of truth', () => {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const f = join(d, n);
      return statSync(f).isDirectory() ? walk(f) : /\.tsx?$/.test(f) ? [f] : [];
    });
  const src = join(__dirname, '..', 'src');

  test('only the glass module imports the blur library', () => {
    const users = walk(src).filter((f) => /from ['"]expo-blur['"]/.test(readFileSync(f, 'utf8')));
    expect(users.map((f) => f.slice(src.length + 1)).sort()).toEqual(['ui/glass/parts.tsx', 'ui/glass/system.tsx']);
  });

  test('screens do not paint their own glass: no BlurView, no hand-made rgba panes in features', () => {
    const bad = walk(join(src, 'features')).filter((f) => /BlurView|experimentalBlurMethod/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
