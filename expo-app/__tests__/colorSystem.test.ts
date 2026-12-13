/**
 * D-210 — semantic colour system. Beyond single-pair contrast (designSystem/glass tests), these
 * check what a chart reader actually faces: several series together, status without colour, and
 * that no literal colour hides outside the theme.
 */
import * as fs from 'fs';
import * as path from 'path';
import { contrast, dark, light, oklab, richColors, type Palette } from '../src/ui/theme';

const dE = (a: string, b: string) => {
  const x = oklab(a), y = oklab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
// Deuteranopia / protanopia simulation (Machado 2009, severity 1.0) in linear sRGB.
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const cvd = (hex: string, m: number[][]) => {
  const c = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const o = m.map((r) => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])));
  return '#' + o.map((v) => Math.round(gam(v) * 255).toString(16).padStart(2, '0')).join('');
};
const DEUT = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]];
const PROT = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];

const themes: [string, Palette][] = [['light', light], ['dark', dark]];

describe.each(themes)('%s — semantic tokens', (_n, p) => {
  test('every semantic ink is AA (4.5:1) on surface and on its container', () => {
    const pairs: [string, string, string][] = [
      ['info', p.info, p.infoContainer], ['savings', p.savings, p.savingsContainer],
      ['investment', p.investment, p.investmentContainer], ['positive', p.positive, p.positiveContainer],
      ['warning', p.warning, p.warningContainer], ['negative', p.negative, p.negativeContainer],
      ['accent', p.accentText, p.accentContainer],
    ];
    for (const [name, ink, box] of pairs) {
      expect({ name, on: 'surface', ok: contrast(ink, p.surface) >= 4.5 }).toEqual({ name, on: 'surface', ok: true });
      expect({ name, on: 'container', ok: contrast(ink, box) >= 4.5 }).toEqual({ name, on: 'container', ok: true });
    }
    expect(contrast(p.balance, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.balance, p.background)).toBeGreaterThanOrEqual(4.5);
  });

  test('chart and bar fills are >= 3:1 on surface (WCAG non-text)', () => {
    for (const c of [...p.data, p.savings, p.investment, p.info, p.cautionBar, p.dangerBar, p.progress])
      expect(contrast(c, p.surface)).toBeGreaterThanOrEqual(3);
  });

  test('unrelated meanings never share a colour', () => {
    const named: Record<string, string> = {
      info: p.info, savings: p.savings, investment: p.investment, balance: p.balance,
      positive: p.positive, warning: p.warning, negative: p.negative, accent: p.accentText,
      chart0: p.data[0],
    };
    const seen = new Map<string, string>();
    for (const [k, v] of Object.entries(named)) {
      const hit = seen.get(v.toLowerCase());
      expect({ k, clashesWith: hit }).toEqual({ k, clashesWith: undefined });
      seen.set(v.toLowerCase(), k);
    }
    expect(p.data[0].toLowerCase()).not.toBe(p.income.toLowerCase());
    expect(p.info.toLowerCase()).not.toBe(p.primary.toLowerCase());
  });

  test('the five financial series stay apart (income, savings, investment, info, balance)', () => {
    const s = { income: p.income, savings: p.savings, investment: p.investment, info: p.info, balance: p.balance };
    const ks = Object.keys(s) as (keyof typeof s)[];
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++)
      expect({ a: ks[i], b: ks[j], ok: dE(s[ks[i]], s[ks[j]]) >= 0.075 }).toEqual({ a: ks[i], b: ks[j], ok: true });
  });

  test('a 6-slice chart (5 ranks + other) is distinguishable, also for colour-blind readers', () => {
    const six = [...p.data, p.dataOther];
    for (const [label, m, min] of [['normal', null, 0.07], ['deuteranopia', DEUT, 0.05], ['protanopia', PROT, 0.05]] as const) {
      const cs = m ? six.map((c) => cvd(c, m as number[][])) : six;
      for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++)
        expect({ label, i, j, ok: dE(cs[i], cs[j]) >= min }).toEqual({ label, i, j, ok: true });
    }
  });

  test('seven series: the five ranks plus savings and investment stay apart', () => {
    const seven = [...p.data, p.savings, p.investment];
    for (let i = 0; i < seven.length; i++) for (let j = i + 1; j < seven.length; j++)
      expect({ i, j, ok: dE(seven[i], seven[j]) >= 0.05 }).toEqual({ i, j, ok: true });
  });

  test('surface levels are visibly stepped: background < surface, container and border read', () => {
    expect(contrast(p.surface, p.background)).toBeGreaterThanOrEqual(1.05);
    expect(contrast(p.outline, p.surface)).toBeGreaterThanOrEqual(1.2);
    expect(contrast(p.surfaceMuted, p.surface)).toBeGreaterThanOrEqual(1.03);
    expect(p.surface).toMatch(/^#[0-9A-Fa-f]{6}$/); // opaque: no alpha channel on any content surface
    expect(p.surfaceMuted).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(p.primaryContainer).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });
});

describe('no literal colours outside the theme (D-210)', () => {
  // Registered, documented exceptions: palettes live here; Flame is the streak illustration.
  const EXEMPT = ['ui/theme.ts', 'ui/brandTone.ts', 'ui/Flame.tsx'];
  const walk = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
  test('only theme.ts, brandTone.ts and Flame.tsx contain hex / rgba literals', () => {
    const root = path.join(__dirname, '..', 'src');
    const bad: string[] = [];
    for (const f of walk(root)) {
      const rel = path.relative(root, f).replace(/\\/g, '/');
      if (EXEMPT.includes(rel)) continue;
      fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
        // `rgba(${TONE.rgb},a)` derives from the brand tone, not a literal.
        const code = line.replace(/rgba\(\$\{TONE\.rgb\},[0-9.]+\)/g, '');
        if (/#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b|rgba?\(\s*\d/.test(code)) bad.push(`${rel}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

// D-213: the detailed home's own colours (owner's mock-up). Text stays AA on its tile and pill.
describe.each([['light', false, light], ['dark', true, dark]] as const)('%s — detailed home (D-213)', (_n, isDark, p) => {
  const k = richColors(isDark);
  it('tile inks read on their tiles and circles', () => {
    for (const [ink, tile, circle] of [[k.inkExpense, k.tileExpense, k.circleExpense], [k.inkIncome, k.tileIncome, k.circleIncome], [k.inkSaved, k.tileSaved, k.circleSaved]]) {
      expect(contrast(ink, tile)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(ink, circle)).toBeGreaterThanOrEqual(3);
      expect(contrast(p.onSurface, tile)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('pills, hero and mint icons are legible', () => {
    expect(contrast(k.onGoldPill, k.goldPill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(k.onDaysPill, k.daysPill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onHero, k.heroTop)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onHero, k.heroBottom)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(k.onIconMint, k.iconMint)).toBeGreaterThanOrEqual(3);
    expect(contrast(p.onSurface, k.rowPill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onSurface, k.cardBottom)).toBeGreaterThanOrEqual(4.5);
  });
  // D-222: greens and greys only. Light slices may go down to 2:1 on white: an intentional exception, since colour is
  // never the only cue there — each slice has its own row with an icon, the name and its percentage.
  it('donut slices stand apart and off the card', () => {
    for (let i = 0; i < k.donut.length; i++) {
      expect(contrast(k.donut[i], k.cardTop)).toBeGreaterThanOrEqual(isDark ? 3 : 2);
      for (let j = i + 1; j < k.donut.length; j++) expect(dE(k.donut[i], k.donut[j])).toBeGreaterThan(0.07);
    }
  });
});
