/**
 * Tharwati Design System — "Emerald & Frankincense"
 * ==================================================
 * Single source of truth for colour, type, spacing, shape, elevation and
 * motion. Rationale and usage rules: docs/DESIGN_SYSTEM.md.
 *
 * Every colour below was generated in OKLCH (perceptually uniform), then
 * verified: text pairs >= 4.5:1, UI boundaries >= 3:1 (WCAG 2.2 AA), and
 * category colours mutually distinguishable. __tests__/designSystem.test.ts
 * re-checks all of it, so a token change that breaks a rule fails CI.
 *
 * LIGHT is the default theme (owner decision, D-020). Dark is optional.
 */
import { TONE } from './brandTone';
import type { TextStyle } from 'react-native';

import { CATEGORY_KEYS, type CategoryKey } from '../domain/models';

// -----------------------------------------------------------------------------
// 1. Primitive scales (OKLCH lightness steps 50 = lightest … 950 = darkest).
//    Rule that holds for every hue: step >= 600 is AA text on white.
//    Components never use primitives directly — only semantic tokens (§2).
// -----------------------------------------------------------------------------
export const Scale = {
  /** Brand. Deep Omani green: growth, stability, trust. */
  emerald: { 50: '#EAFCF4', 100: '#D8F5E8', 200: '#B7E8D3', 300: '#8AD3B7', 400: '#57B695', 500: '#219976', 600: '#027C5D', 700: '#056249', 800: '#024936', 900: '#023124', 950: '#011E15' },
  /** Accent. Frankincense / khanjar gold: value, achievement. Used sparingly. */
  gold: { 50: '#FEF6E8', 100: '#F9EBD4', 200: '#EFD7B0', 300: '#DDBC83', 400: '#C39A51', 500: '#A77A20', 600: '#896103', 700: '#6C4C04', 800: '#513801', 900: '#372501', 950: '#231600' },
  /** Warm neutral (desert sand) for canvas and dividers. */
  sand: { 50: '#F7F7F5', 100: '#EEECEA', 200: '#DDDAD6', 300: '#C4C0BB', 400: '#A5A19A', 500: '#87827B', 600: '#6C6861', 700: '#56524C', 800: '#403D38', 900: '#2B2925', 950: '#1A1815' },
  /** Text neutral with a trace of brand green (never pure black). */
  ink: { 50: '#F6F7F6', 100: '#EBEDEC', 200: '#D8DBDA', 300: '#BEC2C0', 400: '#9EA3A0', 500: '#7F8582', 600: '#656A68', 700: '#4F5451', 800: '#3A3E3C', 900: '#272A28', 950: '#171918' },
  ruby: { 50: '#FEF4F3', 100: '#FEE7E4', 300: '#FFA59E', 600: '#B13937', 700: '#922526', 950: '#350204' },
  amber: { 50: '#FEF5ED', 100: '#FFE8D4', 300: '#F1B274', 600: '#955905', 700: '#764503', 950: '#271300' },
  leaf: { 50: '#ECFCEF', 100: '#DBF5DF', 300: '#95D2A1', 600: '#207D3F', 700: '#09642D', 950: '#001F09' },
  sea: { 50: '#F0F8FE', 100: '#DFEFFE', 300: '#96C7F1', 500: '#4389C1', 600: '#286EA2', 700: '#155785', 950: '#001A2F' },
} as const;

// -----------------------------------------------------------------------------
// 2. Semantic tokens. Screens and components use ONLY these names.
// -----------------------------------------------------------------------------
export { CATEGORY_KEYS } from '../domain/models';
export type { CategoryKey } from '../domain/models';

export interface CategoryTone {
  /** Icon / label colour (AA on `bg` and on surface). */
  fg: string;
  /** Tinted chip / icon-badge background. */
  bg: string;
}

export interface Palette {
  dark: boolean;

  // Surfaces — ivory canvas, white cards: calm, paper-like, premium.
  /** App canvas behind cards. */
  background: string;
  /** Cards, sheets, inputs. */
  surface: string;
  /** Recessed areas: disclaimers, segmented controls. */
  surfaceMuted: string;
  /**
   * Filled neutral layer: progress-bar tracks and neutral icon chips (home plan H1).
   * It must read on the canvas and on a card in both themes. In dark it stands
   * 1.3:1 against a card, where surfaceMuted is 1.1:1 and a track all but vanished.
   * In light it equals surfaceMuted, so light screens look the same.
   */
  surfaceTonal: string;
  /** Signature hero (monthly summary): deep emerald. */
  hero: string;
  onHero: string;
  onHeroMuted: string;
  /** Gold detail on the hero (hairline, small labels). */
  heroAccent: string;
  /** Brand gold #D4AF57 — decoration only: on the deep-green hero or as large marks, never body text. */
  brandGold: string;
  /** Progress bars and rings (non-text, >= 3:1). */
  progress: string;
  /** Budget bar near its limit / over it (non-text, >= 3:1). */
  cautionBar: string;
  dangerBar: string;

  // Text
  onSurface: string;
  /** Secondary text (labels, metadata). */
  onSurfaceMuted: string;
  /** Tertiary text and placeholders — still AA. */
  textSubtle: string;

  // Lines
  /** Hairline dividers and card borders (decorative). */
  outline: string;
  /** Input and control boundaries (>= 3:1, WCAG 1.4.11). */
  borderStrong: string;
  /** Keyboard / accessibility focus ring. */
  focus: string;

  // Disabled controls: a neutral, unmistakably "off" look — never a faded brand colour.
  disabledContainer: string;
  onDisabled: string;

  // Brand
  primary: string;
  onPrimary: string;
  primaryPressed: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  /** Snackbar (toast): inverted surface, its text and its action colour. */
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;

  // Accent (gold): achievements, reached goals, premium moments only.
  accent: string;
  accentText: string;
  accentContainer: string;

  // Status. Always paired with an icon or words — never colour alone.
  positive: string;
  positiveContainer: string;
  warning: string;
  warningContainer: string;
  negative: string;
  negativeContainer: string;
  onNegative: string;
  info: string;
  infoContainer: string;

  // D-210: financial-meaning tokens, one hue each, never shared with Brand / Positive / Warning / Accent.
  /** Savings: teal. */
  savings: string;
  savingsContainer: string;
  /** Investments: violet. */
  investment: string;
  investmentContainer: string;
  /** Balance / net worth: a calm slate, a neutral that is not the spending ink. */
  balance: string;

  // Money semantics (D-021): income is green; ordinary spending is NOT red.
  // Red is reserved for over-budget and negative cash flow.
  income: string;
  expense: string;

  categories: Record<CategoryKey, CategoryTone>;
  /**
   * D-093: chart colours by RANK (largest slice first), not one hue per category.
   * Five curated hues led by the brand emerald and gold — a chart never shows more
   * than five — so every chart reads as one family instead of a 12-hue rainbow.
   * Each is >= 3:1 on surface (WCAG non-text) and >= 0.09 apart in OKLab.
   */
  data: readonly [string, string, string, string, string];
  /** The "everything else" slice: a quiet neutral, never a sixth hue. */
  dataOther: string;
}

const S = Scale;

export const light: Palette = {
  dark: false,
  // D-085: a neutral canvas, as professional finance apps use (was ivory #F7F5EF). White cards
  // read as crisp layers on it, and the brand green is the only colour that speaks.
  // D-104: the one neutral that was off the brand hue (H180 cyan-grey) now sits on it (H150, like
  // surfaceMuted, outline and textSubtle), same lightness — the canvas meets the green band as one family.
  // D-205: one step deeper on the brand hue (was #F3F5F4, 1.09:1 to a white card; now 1.12:1), so white surfaces
  // read as layers without borders or heavy shadows. Kept above the tinted container (1.05:1) and muted text at 4.9:1.
  background: '#F5F7F6', // D-223: the brief's light background
  surface: '#FFFFFF',
  surfaceMuted: '#ECEEED',
  surfaceTonal: '#ECEEED',
  hero: TONE.main, // brand deep green
  onHero: '#FFFFFF',
  onHeroMuted: TONE.onHeroMuted,
  heroAccent: TONE.gold, // brand gold, a hair lighter for 4.5:1 text on the hero
  brandGold: '#E9CB7A', // D-223: one step lighter for 3:1 on the brighter brief hero
  progress: TONE.progress, // D-093: brand emerald, same hue as primary and the hero (was #2E7D68, H172 vs H165)
  cautionBar: '#944E00', // D-210: the warning bronze, so "careful" never shares a hex with gold (achievement)
  dangerBar: '#C94F4F', // brand red (non-text use, 3.7:1)

  onSurface: S.ink[900],
  onSurfaceMuted: S.ink[700],
  textSubtle: '#626C67', // v2: on the ink hue (was cool #626976, the one blue-grey in a warm-green system); 4.6:1 on every surface

  outline: '#E0E3E2',
  borderStrong: '#808583',
  focus: S.emerald[600], // D-094: brand green, not a blue

  disabledContainer: '#DFE1E0',
  onDisabled: '#7C807D',

  primary: TONE.main, // brand deep green
  onPrimary: '#FFFFFF',
  primaryPressed: TONE.deep,
  primaryContainer: TONE.container,
  onPrimaryContainer: TONE.deep,
  inverseSurface: S.ink[900],
  inverseOnSurface: S.ink[50],
  inversePrimary: S.emerald[300],

  accent: S.gold[500],
  accentText: S.gold[700],
  accentContainer: S.gold[50],

  // v2: leaf green (H146), its own hue — 'good news' no longer reads as the brand's buttons (ΔE 0.12 from primary, was 0.03 in dark).
  positive: TONE.main, // D-094: good news is the brand green (three-colour identity)
  positiveContainer: TONE.container,
  // v2: terracotta (H46), half-way between achievement gold (H80) and error red (H23). Was amber #764503,
  // ΔE 0.026 from the gold of a reached goal — 'behind' and 'achieved' looked the same.
  warning: '#944E00', // D-094: bronze, the deep end of the brand gold
  warningContainer: '#FCEFE5',
  negative: '#B14646', // brand red #C94F4F darkened for 4.5:1 text
  negativeContainer: S.ruby[50],
  onNegative: '#FFFFFF',
  info: '#2A64A8', // D-210: information is blue, no longer the brand green (6.0:1 on surface)
  infoContainer: '#E6EEF8',
  savings: '#0B6D7B',
  savingsContainer: '#E0F2F4',
  investment: '#6B3FA0',
  investmentContainer: '#EEE8F7',
  balance: '#46505E',

  income: TONE.main,
  expense: S.ink[900],

  data: ['#1E7A5A', '#BF8029', TONE.mid, '#814C24', '#4A514E'], // D-210: slot 0 is its own leaf green, not the income/brand hex
  dataOther: '#C0C6C3',

  // D-094: one brand tone for every category; the icon and the name tell them apart, not a rainbow.
  categories: {
    housing: { fg: TONE.main, bg: TONE.container },
    food: { fg: TONE.main, bg: TONE.container },
    transport: { fg: TONE.main, bg: TONE.container },
    utilities: { fg: TONE.main, bg: TONE.container },
    telecom: { fg: TONE.main, bg: TONE.container },
    health: { fg: TONE.main, bg: TONE.container },
    education: { fg: TONE.main, bg: TONE.container },
    family: { fg: TONE.main, bg: TONE.container },
    shopping: { fg: TONE.main, bg: TONE.container },
    entertainment: { fg: TONE.main, bg: TONE.container },
    debt: { fg: TONE.main, bg: TONE.container },
    other: { fg: TONE.main, bg: TONE.container },
  },
};

export const dark: Palette = {
  dark: true,
  // D-124: calm, not black. A deep green-grey night on the brand hue (H160), so the dark theme reads
  // as the same family as the light one. Was near-black #0A0B0B (D-085), which the owner disliked (D-101).
  background: '#0D1915',
  // H6 (D-069): a card is one tonal step above the canvas, so it reads as a layer
  // without leaning on its outline (was #161B18, 1.08:1; now 1.14:1). Muted and
  // tonal move up with it and keep their distance from the card.
  surface: '#172923', // D-223: the brief's dark surface
  surfaceMuted: '#1D312A',
  surfaceTonal: '#263D35',
  hero: '#093F31', // v2: a step deeper than light's hero — same brand green without glare on near-black (white text 11.9:1)
  onHero: '#FFFFFF',
  onHeroMuted: S.emerald[100],
  heroAccent: S.gold[300],
  brandGold: '#D4AF57',
  progress: S.emerald[300],
  cautionBar: '#E3975A', // D-210: the warning terracotta, not gold
  dangerBar: S.ruby[300],

  onSurface: S.ink[50],
  onSurfaceMuted: S.ink[300],
  textSubtle: S.ink[400],

  outline: '#2C433B',
  borderStrong: '#6B7773',
  focus: S.emerald[300],

  disabledContainer: '#222B28',
  onDisabled: '#828984',

  primary: S.emerald[300],
  onPrimary: S.emerald[950],
  primaryPressed: S.emerald[200],
  primaryContainer: S.emerald[900],
  onPrimaryContainer: S.emerald[100],
  inverseSurface: S.ink[100],
  inverseOnSurface: S.ink[900],
  inversePrimary: S.emerald[700],

  accent: S.gold[400],
  accentText: S.gold[300],
  accentContainer: '#2A2110',

  positive: S.emerald[300], // v2: same leaf hue as light (was H150 vs H173), ΔE 0.07 from primary (was 0.03)
  positiveContainer: S.emerald[900],
  warning: '#E3975A', // D-094: bronze // v2: terracotta, ΔE 0.07 from gold and from red (was 0.036 from gold)
  warningContainer: '#301D0D',
  negative: S.ruby[300],
  negativeContainer: '#2E1514',
  onNegative: S.ruby[950],
  info: '#7FA9F0',
  infoContainer: '#142133',
  savings: '#5AC8E6',
  savingsContainer: '#10262B',
  investment: '#C9A8F2',
  investmentContainer: '#241D38',
  balance: '#B5BECB',

  income: S.emerald[300],
  expense: S.ink[50],

  data: ['#57B695', '#EBBC63', '#B7E8D3', '#C18154', '#7D837F'],
  dataOther: '#515754',

  // D-094: one brand tone for every category; the icon and the name tell them apart, not a rainbow.
  categories: {
    housing: { fg: '#8AD3B7', bg: '#023124' },
    food: { fg: '#8AD3B7', bg: '#023124' },
    transport: { fg: '#8AD3B7', bg: '#023124' },
    utilities: { fg: '#8AD3B7', bg: '#023124' },
    telecom: { fg: '#8AD3B7', bg: '#023124' },
    health: { fg: '#8AD3B7', bg: '#023124' },
    education: { fg: '#8AD3B7', bg: '#023124' },
    family: { fg: '#8AD3B7', bg: '#023124' },
    shopping: { fg: '#8AD3B7', bg: '#023124' },
    entertainment: { fg: '#8AD3B7', bg: '#023124' },
    debt: { fg: '#8AD3B7', bg: '#023124' },
    other: { fg: '#8AD3B7', bg: '#023124' },
  },
};

/** Tone for a category: built-ins by key; custom ones by their icon slot. */
/**
 * D-086: category ICONS are monochrome — ink on a neutral disc — as professional
 * finance apps draw them. Colour is kept for data (charts, the spending bar),
 * where it carries meaning; on every row it only added noise.
 */
export function iconTone(p: Palette, onCard = true): CategoryTone {
  return { fg: p.onSurface, bg: onCard ? p.surfaceMuted : p.surface };
}

export function categoryTone(p: Palette, key: string | null, iconCode: number): CategoryTone {
  const k = (key && (CATEGORY_KEYS as readonly string[]).includes(key) ? key : CATEGORY_KEYS[iconCode]) as CategoryKey | undefined;
  return p.categories[k ?? 'other'];
}

// -----------------------------------------------------------------------------
// 3. Typography — IBM Plex Sans Arabic (Arabic + Latin, one family).
//    Arabic letterforms need more vertical room than Latin: body line-height
//    is 1.6×, headings 1.4×. Base 15/24 on a 1.2 modular scale. Money uses
//    tabular figures so columns of amounts align.
// -----------------------------------------------------------------------------
export const Fonts = {
  /** D-102: only for the one main number of a screen — large and light reads as quiet confidence. */
  light: 'IBMPlexSansArabic-Light',
  regular: 'IBMPlexSansArabic-Regular',
  medium: 'IBMPlexSansArabic-Medium',
  bold: 'IBMPlexSansArabic-Bold',
} as const;

const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/**
 * The type scale (D-077). Every size is one of Apple's default Dynamic Type
 * sizes (HIG: Large Title 34, Title 1 28, Title 2 22, Title 3 20, Callout 16,
 * Subheadline 15, Footnote 13). As in Apple's and Material 3's own scales,
 * nothing is bold: large text is set in Medium and gets its weight from its
 * size (the hero number goes further: Light, D-102), so a screen reads calm instead of loud. Line heights are ~1.4–1.6 ×
 * the size, which Arabic needs for its marks. A test holds all of this.
 */
export const Type = {
  /** The one main number of a screen (Large Title 34). */
  hero: { fontFamily: Fonts.light, fontSize: 34, lineHeight: 46, letterSpacing: -0.3, ...tabular },
  /** Secondary large amounts (Title 1, 28). */
  display: { fontFamily: Fonts.medium, fontSize: 28, lineHeight: 40, ...tabular },
  /** Screen titles (Title 2, 22). */
  headline: { fontFamily: Fonts.medium, fontSize: 22, lineHeight: 32 },
  /** Section titles on the canvas, onboarding titles (Title 3, 20). */
  title: { fontFamily: Fonts.medium, fontSize: 20, lineHeight: 30 },
  /** Card titles, buttons, emphasised rows (Callout, 16). */
  subtitle: { fontFamily: Fonts.medium, fontSize: 16, lineHeight: 24 },
  /** Default reading text (Subheadline, 15). */
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 26 },
  /** Metadata, helper and error text (Footnote, 13). */
  small: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 23 },
  /** Field labels, chips (Footnote, 13, Medium). */
  label: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 23 },
  /** Amount in a list row (Callout, 16, Medium, tabular figures). */
  amount: { fontFamily: Fonts.medium, fontSize: 16, lineHeight: 24, ...tabular },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof Type;

// -----------------------------------------------------------------------------
// 4. Space (4-pt grid), shape, touch.
// -----------------------------------------------------------------------------
export const Space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, gutter: 20 } as const;

/** Soft, not bubbly: generous radii read as premium but stay serious. */
export const Radii = { xs: 6, sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/**
 * D-205: bottom navigation dimensions, in one place. The capsule is 56 pt (was 64): enough for a 20 pt icon and a
 * 12 pt label with a 48 pt target, without eating the screen. `clearance` is the bottom padding a scrolling page
 * needs so its last line always stops above the bar, on any device's home-indicator inset.
 */
export const Nav = {
  height: 56,
  icon: 20,
  label: 12,
  offset: (insetBottom: number) => Math.max(insetBottom - 8, 12),
  clearance: (insetBottom: number) => 56 + Math.max(insetBottom - 8, 12) + 24,
} as const;

/** Minimum interactive target (Material 48dp; WCAG 2.5.8). */
export const MIN_TAP = 48;

/**
 * D-244 component dimensions, on the 4-pt grid (a test enforces it). Every control height in the app comes from here:
 * - control 48: primary/secondary buttons and text fields (= MIN_TAP).
 * - controlSm 40: in-card buttons and filter chips (their hit area is padded to 48 by hitSlop where needed).
 * - segment 36: the segmented control's thumb (3-pt track padding: a 42 track).
 * - chipSm 32: read-only tags.
 * - disc 40 / discSm 32: the round icon wells beside a figure or a row.
 * - sheetHandle 40×4: the grab bar on a bottom sheet.
 */
export const Size = { control: MIN_TAP, controlSm: 40, segment: 36, chipSm: 32, disc: 40, discSm: 32, sheetHandleW: 40, sheetHandleH: 4 } as const;

/** D-244 border widths: one hairline for panes and outlines, one strong stroke for a selected or focused control. */
export const Border = { hairline: 1, strong: 2 } as const;

/**
 * Icon sizes (D-076): one scale for the whole app, after Material 3 (18 / 20 /
 * 24 dp) and Apple's small / medium / large symbol scales. Screens never pass
 * a raw number (a test enforces it).
 * - xs 14: beside small text (meta lines, notes).
 * - sm 16: beside labels and inside chips.
 * - md 18: beside body text in lists.
 * - lg 20: inside buttons, fields and compact controls.
 * - xl 24: standalone icons (the default; the Material standard).
 * - feature / hero / display: inside large badges and illustrations.
 */
export const IconSize = { xs: 14, sm: 16, md: 18, lg: 20, xl: 24, feature: 40, hero: 48, display: 72 } as const;

// -----------------------------------------------------------------------------
// 5. Elevation. Luxury = restraint: hairlines first, shadows barely there and
//    tinted with the brand ink (never grey-black smudges).
// -----------------------------------------------------------------------------
export const Elevation = {
  /** Cards on the canvas. */
  raised: { shadowColor: '#023124', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  /** Floating action button, sheets. */
  overlay: { shadowColor: '#023124', shadowOpacity: 0.14, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
} as const;

// -----------------------------------------------------------------------------
// 5b. Glass (D-072, D-073, D-221, D-231). Frosted panes with a bright top rim over a soft
// emerald-and-mint ambient light. The colours live here; the per-surface numbers
// (blur, opacity, shadow, radius) live in ui/glass/tokens.ts. Every pairing is checked in
// __tests__/glass.test.tsx: text on a pane still passes AA.
// -----------------------------------------------------------------------------

/** `#RRGGBB` at an opacity, as `rgba()`. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${alpha})`;
}

/** The solid colour `top` at `alpha` over `bottom` makes (both `#RRGGBB`). For contrast checks. */
export function composite(top: string, alpha: number, bottom: string): string {
  const ch = (c: string, i: number) => parseInt(c.replace('#', '').slice(i, i + 2), 16);
  const mix = (i: number) => Math.round(alpha * ch(top, i) + (1 - alpha) * ch(bottom, i));
  return `#${[0, 2, 4].map((i) => mix(i).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/**
 * D-221: maximum glass (owner: «عزز المظهر الزجاجي أقصى درجة»), on a clean canvas (owner: «لا اريد الوان
 * متباينة بالخلف… نظيف، smooth»): one soft wash of the brand green, no other hues, sits behind every screen; cards are frosted panes over it with a bright top rim. The numbers are
 * checked in __tests__/glass.test.tsx: text on a card, over the strongest point of the aurora, stays AA.
 */
export type AuroraBlob = { color: string; alpha: number; cx: number; cy: number; r: number };
export type GlassTokens = {
  /** Card pane: colour and opacity. */
  pane: string;
  paneAlpha: number;
  /** Hairline round the pane (cool grey in light, a white line in dark), and the brighter rim along its top edge. */
  edge: string;
  edgeAlpha: number;
  rim: string;
  rimAlpha: number;
  /** The coloured light behind the panes (centre and radius as fractions of the screen). */
  aurora: readonly AuroraBlob[];
  /** Tab bar pane where the system has no glass of its own. */
  bar: string;
  barAlpha: number;
  /** D-231: the soft ambient shadow colour (emerald-tinted) and the blur tint the system material takes. */
  shadow: string;
  tint: 'light' | 'dark';
};
export function glassTokens(isDark: boolean): GlassTokens {
  return isDark
    ? {
        pane: '#1A2622', paneAlpha: 0.62,
        edge: '#B7F0D6', edgeAlpha: 0.12,
        rim: '#D8FFEE', rimAlpha: 0.26,
        // D-231: deep forest, lit by emerald from above and mint from the side, so the panes have something to frost.
        aurora: [
          { color: '#1E8F66', alpha: 0.3, cx: 0.85, cy: 0.0, r: 1.15 },
          { color: '#2FA673', alpha: 0.16, cx: 0.05, cy: 0.5, r: 0.9 },
          { color: '#0F6B4D', alpha: 0.26, cx: 0.9, cy: 1.0, r: 1.1 },
        ],
        bar: '#101A17', barAlpha: 0.72,
        shadow: '#000000', tint: 'dark',
      }
    : {
        pane: '#FFFFFF', paneAlpha: 0.62,
        edge: '#8FA39B', edgeAlpha: 0.32,
        rim: '#FFFFFF', rimAlpha: 1,
        // D-231: warm white with emerald and mint light behind the frost.
        aurora: [
          { color: '#2FA673', alpha: 0.2, cx: 0.85, cy: 0.0, r: 1.0 },
          { color: '#8FE3BE', alpha: 0.24, cx: 0.05, cy: 0.5, r: 0.9 },
          { color: '#F3E7C9', alpha: 0.5, cx: 0.1, cy: 1.0, r: 1.0 },
        ],
        bar: '#FFFFFF', barAlpha: 0.66,
        shadow: '#0B3B2E', tint: 'light',
      };
}

// -----------------------------------------------------------------------------
// 6. Motion. Short and calm; respect the OS "reduce motion" setting.
// -----------------------------------------------------------------------------
/**
 * D-242 motion language — one set of durations for the whole app. UI feedback is `fast`/`base`,
 * entrances `slow`, list entrances step by `stagger`, a celebration lasts `celebrate`, and the one
 * ambient loop (onboarding) breathes at `ambient`. Every animation is skipped under Reduce Motion.
 */
export const Motion = { fast: 120, pop: 140, base: 200, slow: 320, stagger: 60, celebrate: 700, ambient: 1800 } as const;

// -----------------------------------------------------------------------------
// Utilities
// -----------------------------------------------------------------------------

/** WCAG 2.x contrast ratio between two #RRGGBB colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const ch = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
  };
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Colour in OKLab — used to check that category colours are distinguishable. */
export function oklab(hex: string): [number, number, number] {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const [r, g, b] = c;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// -----------------------------------------------------------------------------
// Spending-calendar heat levels (0 = none … 4 = most). Alphas chosen so day
// numbers keep 4.5:1 on every level in both themes (tested).
// -----------------------------------------------------------------------------
const HEAT_ALPHA = (p: Palette) => ['00', '26', '55', p.dark ? 'AA' : '88', 'FF'];
/** Fill for heat level 0..4 (primary at increasing opacity). */
export const heatFill = (p: Palette, level: number) => (level <= 0 ? 'transparent' : level >= 4 ? p.primary : p.primary + HEAT_ALPHA(p)[level]);
/** Opacity (0..1) of a heat level, for contrast checks. */
export const heatOpacity = (p: Palette, level: number) => parseInt(HEAT_ALPHA(p)[Math.max(0, Math.min(4, level))], 16) / 255;
/** Text colour for a day number drawn on a heat level. */
export const heatText = (p: Palette, level: number) => (level >= 4 || (level === 3 && p.dark) ? p.onPrimary : p.onSurface);

/**
 * D-210: the ONLY literal colours allowed outside the palettes. They are intentional visual
 * exceptions, not themeable tokens: they must look identical in light and dark.
 *  - white/black: text and thumbs on a coloured fill that is itself fixed (hero, share card, switch thumb).
 *  - gold: the brand gold on the celebration / share artwork.
 *  - hero*: the dark-mode hero wallpaper stops (one step deeper than the light hero).
 *  - scrim*: modal dimmers behind sheets and the tour.
 *  - navDark: the floating nav bar fill in dark mode — the one Liquid Glass surface (D-210).
 * Flame.tsx (the streak flame) and brandTone.ts keep their own documented palettes.
 */
export const Fixed = {
  white: '#FFFFFF',
  black: '#000000',
  gold: '#D4AF57',
  goldRgb: '212,175,87',
  goldDeep: '#A77A20',
  goldLight: '#F1D795',
  walletDeep: '#0B3F30',
  walletMid: '#16654C',
  walletLight: '#2E8A69',
  onGold: '#0E3B2B',
  heroDeepTop: '#0F4B3B',
  heroDeep: '#093F31',
  heroDeepBottom: '#062A20',
  scrimLight: 'rgba(10,20,16,0.30)',
  scrimDark: 'rgba(0,0,0,0.5)',
  scrimNavLight: 'rgba(10,20,16,0.42)',
  scrimNavDark: 'rgba(0,0,0,0.6)',
  scrimTour: 'rgba(8,20,16,0.68)',
  navDark: '#1A1C1C',
} as const;

/**
 * D-213: the owner's detailed-home mock-up, colour for colour. Used only by `features/home/rich`.
 * Tinted tiles and gradients are deliberate here (the owner's call, recorded in DECISIONS.md);
 * every text colour below is >= 4.5:1 on the surface it sits on (see colorSystem.test.ts).
 */
export function richColors(isDark: boolean) {
  return isDark
    ? {
        heroTop: '#0E4A39', heroBottom: '#052A1F', swoosh: '#1A6B52',
        ringFrom: '#A6E9C2', ringTo: '#2FA673', ringTrack: 'rgba(255,255,255,0.12)',
        daysPill: '#7FD6A4', onDaysPill: '#06301F',
        goldPill: '#E2BE6A', onGoldPill: '#3A2A05',
        cardTop: '#1E2B26', cardBottom: '#16231E', cardBorder: '#2A3A33',
        tileExpense: '#2C1A1C', tileIncome: '#14281E', tileSaved: '#2B2414',
        inkExpense: '#FF8F96', inkIncome: '#6FD39C', inkSaved: '#E9C46A',
        circleExpense: '#4A2328', circleIncome: '#1D4330', circleSaved: '#4A3B17',
        // D-222: one hue, five steps — categories read by rank, not by a rainbow.
        donut: ['#3FB487', '#8ADBB0', '#D4EFE0', '#A8B8B1', '#6F807A'] as readonly string[],
        rowPill: '#1F2925', iconMint: '#1E3A2F', onIconMint: '#8AD3B7',
      }
    : {
        heroTop: '#087A5A', heroBottom: '#065C44', swoosh: '#14906C', // D-223: brief green
        ringFrom: '#A6E9C2', ringTo: '#2FA673', ringTrack: 'rgba(255,255,255,0.14)',
        daysPill: '#7FD6A4', onDaysPill: '#06301F',
        goldPill: '#E2BE6A', onGoldPill: '#3A2A05',
        cardTop: '#FFFFFF', cardBottom: '#E6F3EC', cardBorder: '#DCEBE3',
        tileExpense: '#FDEBED', tileIncome: '#E4F5EC', tileSaved: '#FBF0DA',
        inkExpense: '#C8323E', inkIncome: '#127A49', inkSaved: '#94650A',
        circleExpense: '#FAD3D7', circleIncome: '#C9EDD9', circleSaved: '#F4DDAA',
        // D-222: one hue, five steps — categories read by rank, not by a rainbow.
        donut: ['#0B4A37', '#2FA673', '#6DBE95', '#6B7570', '#A9B3AE'] as readonly string[],
        rowPill: '#F3F6F5', iconMint: '#DDF1E7', onIconMint: '#14694C',
      };
}

/**
 * D-217: the fintech design system's measures. Every card, row, badge, figure and chart on the six main
 * screens (Transactions, Budgets, Accounts, Wealth, Analytics, Profile) takes its size from here, so the
 * screens line up when you swipe between them. Colours stay in the palette (`p`) and `finColors` below.
 */
export const Fin = {
  /** One corner radius for every card. */
  radius: 20,
  /** D-218: the inner padding of a screen's main card. */
  heroPad: 20,
  /** D-218: one row height in every list. */
  row: 64,
  /** Inner padding of every card. */
  pad: 16,
  /** Space between blocks inside a card, and between cards. */
  gap: 12,
  /** The icon badge at the start of every row. */
  badge: 40,
  badgeRadius: 12,
  /** The screen's main figure. */
  figure: 34,
  figureLine: 44,
  /** Line weights for charts: the data line, reference lines and the axis. */
  stroke: 2.25,
  refStroke: 1.25,
  axisStroke: 1,
} as const;

/** D-217: the one semantic colour set (income/growth, expense/negative, warning, neutral), ink on its own tint — AA (colorSystem test). */
export function finColors(isDark: boolean) {
  const k = richColors(isDark);
  return {
    income: k.inkIncome,
    incomeBg: k.tileIncome,
    expense: k.inkExpense,
    expenseBg: k.tileExpense,
    warning: k.inkSaved,
    warningBg: k.tileSaved,
    neutralBg: k.rowPill,
    surface: k.cardTop,
    line: k.cardBorder,
    badgeBg: k.iconMint,
    badgeInk: k.onIconMint,
  };
}
