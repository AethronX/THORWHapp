/**
 * D-231: the glass design system's numbers, in one place. Colours come from `glassTokens` (theme.ts);
 * everything a surface needs to know about HOW MUCH glass it is lives here, so no screen picks its own
 * blur, opacity, border or shadow.
 *
 * Glass is used by hierarchy, not everywhere:
 * - `hero`, `stat`, `header`, `bar`, `modal` sit over content or over the band, so they blur what is behind them;
 * - `card`, `input`, `button`, `chip` are translucent panes over the ambient light only (no blur layer: a
 *   long list of them must scroll at full speed);
 * - figures are never drawn on a blur layer of their own: a pane's fill is always high enough that
 *   text on it passes AA (checked in __tests__/glass.test.tsx).
 */
import { Fin, Radii } from '../theme';

export type GlassLevel = 'card' | 'hero' | 'stat' | 'header' | 'bar' | 'modal' | 'input' | 'button' | 'chip';
export type GlassShadow = 'none' | 'card' | 'float' | 'modal';

export type LevelSpec = {
  /** Pane opacity, light and dark. */
  alpha: { light: number; dark: number };
  /** Blur strength (expo-blur 0–100) where the platform can blur; 0 = no blur layer. */
  blur: number;
  shadow: GlassShadow;
  /** The lowest opacity the pane may have where the platform cannot blur: a see-through pane with no blur is noise. */
  frostMin: number;
};

export const GLASS_LEVELS: Record<GlassLevel, LevelSpec> = {
  card: { alpha: { light: 0.62, dark: 0.6 }, blur: 0, shadow: 'card', frostMin: 0 },
  hero: { alpha: { light: 0.74, dark: 0.52 }, blur: 40, shadow: 'float', frostMin: 0.82 },
  stat: { alpha: { light: 0.74, dark: 0.56 }, blur: 28, shadow: 'card', frostMin: 0.8 },
  input: { alpha: { light: 0.7, dark: 0.5 }, blur: 0, shadow: 'none', frostMin: 0 },
  button: { alpha: { light: 0.6, dark: 0.42 }, blur: 0, shadow: 'none', frostMin: 0 },
  chip: { alpha: { light: 0.55, dark: 0.4 }, blur: 0, shadow: 'none', frostMin: 0 },
  header: { alpha: { light: 0.72, dark: 0.7 }, blur: 60, shadow: 'none', frostMin: 0.96 },
  bar: { alpha: { light: 0.66, dark: 0.72 }, blur: 60, shadow: 'float', frostMin: 0.95 },
  modal: { alpha: { light: 0.88, dark: 0.9 }, blur: 70, shadow: 'modal', frostMin: 0.97 },
};

/** Corner radii: one card radius, one control radius, one sheet radius, and the pill. No other values. */
export const GLASS_RADIUS = { card: Fin.radius, control: Radii.md, sheet: Radii.xl, pill: Radii.pill } as const;

/** Soft ambient shadows (the colour comes from `glassTokens(...).shadow`). Android draws elevation through the fill, so no elevation there. */
export const GLASS_SHADOW: Record<Exclude<GlassShadow, 'none'>, { opacity: { light: number; dark: number }; radius: number; y: number }> = {
  card: { opacity: { light: 0.08, dark: 0.35 }, radius: 18, y: 8 },
  float: { opacity: { light: 0.14, dark: 0.5 }, radius: 26, y: 12 },
  modal: { opacity: { light: 0.2, dark: 0.6 }, radius: 36, y: 16 },
};

/** The pane's opacity for a level in a theme, raised to the frost minimum where the platform cannot blur. */
export function paneAlpha(level: GlassLevel, isDark: boolean, canBlur: boolean): number {
  const spec = GLASS_LEVELS[level];
  const a = isDark ? spec.alpha.dark : spec.alpha.light;
  return spec.blur > 0 && !canBlur ? Math.max(a, spec.frostMin) : a;
}
