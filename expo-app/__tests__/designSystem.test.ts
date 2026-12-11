/** @jest-environment node */
import { AppController } from '../src/state/appController';
import { CATEGORY_KEYS, contrast, dark, heatOpacity, heatText, light, oklab, Palette, Scale } from '../src/ui/theme';
import { SqlJsDriver } from './helpers/sqlJsDriver';

const AA_TEXT = 4.5;
const AA_UI = 3; // WCAG 1.4.11 non-text contrast

function textPairs(p: Palette): [string, string, string][] {
  const surfaces: [string, string][] = [
    ['background', p.background],
    ['surface', p.surface],
    ['surfaceMuted', p.surfaceMuted],
  ];
  const texts: [string, string][] = [
    ['onSurface', p.onSurface],
    ['onSurfaceMuted', p.onSurfaceMuted],
    ['textSubtle', p.textSubtle],
    ['primary', p.primary],
    ['accentText', p.accentText],
    ['positive', p.positive],
    ['warning', p.warning],
    ['negative', p.negative],
    ['info', p.info],
    ['income', p.income],
    ['expense', p.expense],
  ];
  const out: [string, string, string][] = [];
  for (const [tn, t] of texts) for (const [sn, sv] of surfaces) out.push([`${tn} on ${sn}`, t, sv]);
  out.push(
    ['onPrimary on primary', p.onPrimary, p.primary],
    ['onPrimary on primaryPressed', p.onPrimary, p.primaryPressed],
    ['onPrimaryContainer on primaryContainer', p.onPrimaryContainer, p.primaryContainer],
    ['primary on primaryContainer', p.primary, p.primaryContainer],
    ['accentText on accentContainer', p.accentText, p.accentContainer],
    ['positive on positiveContainer', p.positive, p.positiveContainer],
    ['warning on warningContainer', p.warning, p.warningContainer],
    ['negative on negativeContainer', p.negative, p.negativeContainer],
    ['info on infoContainer', p.info, p.infoContainer],
    ['onNegative on negative', p.onNegative, p.negative],
    ['onHero on hero', p.onHero, p.hero],
    ['onHeroMuted on hero', p.onHeroMuted, p.hero],
    ['heroAccent on hero', p.heroAccent, p.hero],
  );
  for (const k of CATEGORY_KEYS) {
    const c = p.categories[k];
    out.push([`category ${k} fg on its bg`, c.fg, c.bg], [`category ${k} fg on surface`, c.fg, p.surface]);
  }
  return out;
}

for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  describe(`${name} palette`, () => {
    test('every value is a #RRGGBB colour', () => {
      const values: string[] = [];
      for (const [k, v] of Object.entries(p)) {
        if (k === 'categories') for (const t of Object.values(v as Palette['categories'])) values.push(t.fg, t.bg);
        else if (typeof v === 'string') values.push(v);
      }
      for (const v of values) expect(v).toMatch(/^#[0-9A-F]{6}$/);
    });

    test.each(textPairs(p))(`text: %s >= 4.5:1`, (_label, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    test.each([
      ['input border on surface', p.borderStrong, p.surface],
      ['input border on background', p.borderStrong, p.background],
      ['focus ring on surface', p.focus, p.surface],
      ['filled button on background', p.primary, p.background],
      ['gold accent on surface', p.accent, p.surface],
      ['brand gold on the deep-green hero', p.brandGold, p.hero],
      ['progress bar on its track', p.progress, p.surfaceMuted],
      ['progress bar on surface', p.progress, p.surface],
      ['near-limit bar on its track', p.cautionBar, p.surfaceMuted],
      ['over-limit bar on its track', p.dangerBar, p.surfaceMuted],
    ])(`UI boundary: %s >= 3:1`, (_label, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA_UI);
    });

    test('categories share one brand tone (D-094: three-colour identity)', () => {
      expect(new Set(CATEGORY_KEYS.map((k) => p.categories[k].fg)).size).toBe(1);
    });

    test('chart colours (D-093): >= 3:1 on surface and clearly apart (ΔE >= 0.09)', () => {
      for (const c of p.data) expect(contrast(c, p.surface)).toBeGreaterThanOrEqual(AA_UI);
      for (let i = 0; i < p.data.length; i++)
        for (let j = i + 1; j < p.data.length; j++) {
          const a = oklab(p.data[i]);
          const b = oklab(p.data[j]);
          expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThanOrEqual(0.09);
        }
    });

    test('ordinary spending is never shown in the error colour', () => {
      expect(p.expense).not.toBe(p.negative);
      expect(p.income).not.toBe(p.negative);
    });
  });
}

test('primitive scales get darker step by step (perceptual lightness)', () => {
  for (const [name, scale] of Object.entries(Scale)) {
    const steps = Object.keys(scale)
      .map(Number)
      .sort((a, b) => a - b);
    const L = steps.map((s) => oklab((scale as Record<number, string>)[s])[0]);
    for (let i = 1; i < L.length; i++) expect({ name, step: steps[i], darker: L[i] < L[i - 1] }).toEqual({ name, step: steps[i], darker: true });
  }
});

test('rule: step 600+ of every hue is AA text on white', () => {
  for (const scale of Object.values(Scale)) {
    for (const [step, hex] of Object.entries(scale)) {
      if (Number(step) >= 600) expect(contrast(hex, '#FFFFFF')).toBeGreaterThanOrEqual(AA_TEXT);
    }
  }
});

test('light theme is the default for new and existing users', async () => {
  const app = new AppController(new SqlJsDriver());
  await app.init();
  expect(app.getState().themeMode).toBe('light');
  await app.dispose();
});

test('spending-calendar day numbers keep 4.5:1 on every heat level (light and dark)', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const blend = (fg: string, bg: string, a: number) =>
    '#' +
    rgb(fg)
      .map((c, i) =>
        Math.round(c * a + rgb(bg)[i] * (1 - a))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  for (const p of [light, dark]) {
    for (const lv of [1, 2, 3, 4]) {
      const cell = blend(p.primary, p.surface, heatOpacity(p, lv));
      expect(contrast(heatText(p, lv), cell)).toBeGreaterThanOrEqual(AA_TEXT);
    }
  }
});

test('snackbar (toast) text and action keep 4.5:1 on the inverse surface', () => {
  for (const p of [light, dark]) {
    expect(contrast(p.inverseOnSurface, p.inverseSurface)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrast(p.inversePrimary, p.inverseSurface)).toBeGreaterThanOrEqual(AA_TEXT);
  }
});

// -----------------------------------------------------------------------------
// Colour system v2: meaning must survive at a glance, not only pass contrast.
// -----------------------------------------------------------------------------
const lch = (hex: string) => {
  const [L, a, b] = oklab(hex);
  return { L, C: Math.hypot(a, b), H: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
};
const dE = (x: string, y: string) => {
  const [a, b] = [oklab(x), oklab(y)];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};
const hueGap = (x: string, y: string) => {
  const d = Math.abs(lch(x).H - lch(y).H) % 360;
  return Math.min(d, 360 - d);
};

for (const [name, p] of [
  ['light', light],
  ['dark', dark],
] as const) {
  describe(`${name} palette — v2 meaning rules`, () => {
    test('"behind / near the limit" never looks like "achieved" or like an error', () => {
      expect(dE(p.warning, p.accentText)).toBeGreaterThanOrEqual(0.07);
      expect(dE(p.warning, p.negative)).toBeGreaterThanOrEqual(0.07);
      expect(dE(p.accentText, p.negative)).toBeGreaterThanOrEqual(0.07);
    });
    test('good news speaks in the brand green (D-094)', () => {
      expect(dE(p.positive, p.primary)).toBeLessThanOrEqual(0.02);
      expect(p.income).toBe(p.positive);
    });
    test('chrome and chart ranks keep the brand hues; D-210 adds only the four financial-meaning hues', () => {
      const ok = (hex: string) => {
        const c = lch(hex);
        return c.C < 0.03 || (c.H >= 150 && c.H <= 180) || (c.H >= 45 && c.H <= 95);
      };
      // D-210: info / savings / investment / balance are the deliberate non-brand hues (see colorSystem.test.ts).
      for (const c of [p.primary, p.positive, p.focus, p.progress, p.warning, p.accent, p.accentText, p.cautionBar, ...p.data, p.dataOther]) expect({ c, ok: ok(c) }).toEqual({ c, ok: true });
    });
    test('each status ink sits on a container of its own hue', () => {
      for (const [ink, box] of [
        [p.positive, p.positiveContainer],
        [p.warning, p.warningContainer],
        [p.negative, p.negativeContainer],
        [p.accentText, p.accentContainer],
        [p.info, p.infoContainer],
      ])
        expect(hueGap(ink, box)).toBeLessThanOrEqual(15);
    });
    test('text neutrals are one family: near-grey, never a cool cast', () => {
      for (const t of [p.onSurface, p.onSurfaceMuted, p.textSubtle]) {
        const c = lch(t);
        expect(c.C).toBeLessThanOrEqual(0.015);
        if (c.C > 0.004) expect(c.H > 60 && c.H < 200).toBe(true);
      }
    });
    test('disabled controls are neutral and still legible', () => {
      expect(lch(p.disabledContainer).C).toBeLessThanOrEqual(0.015);
      expect(contrast(p.onDisabled, p.disabledContainer)).toBeGreaterThanOrEqual(2.5);
      expect(dE(p.disabledContainer, p.primaryContainer)).toBeGreaterThanOrEqual(0.02);
    });
  });
}

test('status hues keep the same meaning in light and dark', () => {
  for (const k of ['positive', 'warning', 'negative', 'accentText', 'info'] as const) expect(hueGap(light[k], dark[k])).toBeLessThanOrEqual(12);
});
