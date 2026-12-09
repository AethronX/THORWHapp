/** Read-only data display: amounts, progress, chips, totals, badges, hero and status. */
import { ReactNode } from 'react';
import { StyleProp, TextStyle, View } from 'react-native';
import { useUi } from '../AppContext';
import { categoryIcon } from '../format';
import { useCountUp } from '../motion';
import { IconName } from '../icons';
import type { Category } from '../../domain/models';
import { HeroSheen } from '../glass';
import { iconTone, glassOf, IconSize, Radii, Space, type Palette } from '../theme';
import { Icon, T, Variant } from './Text';
import { Row } from './Layout';

/** An amount that counts up to its new value (static with Reduce Motion). */
export function AnimatedAmount({ minor, variant = 'display', color, testID, fit, style }: { minor: number; variant?: Variant; color?: string; testID?: string; fit?: boolean; style?: StyleProp<TextStyle> }) {
  const { money } = useUi();
  const shown = useCountUp(minor);
  return (
    <T variant={variant} color={color} testID={testID} fit={fit} style={style}>
      {money(shown)}
    </T>
  );
}

// -- inputs -------------------------------------------------------------------

export type BarTone = 'progress' | 'caution' | 'danger' | 'primary' | 'onHero';

/**
 * The one progress bar (home plan H1): same shape everywhere, a rounded fill
 * from the start edge (right in Arabic), on the `surfaceTonal` track.
 * - `onHero` sits on the deep-green hero: gold fill on a faint white track.
 * - Without `label` it is decoration and hidden from screen readers; the caller
 *   states the value in words.
 * - With `label` it is announced as a progress bar with its percentage.
 */
export function ProgressBar({ value, tone = 'progress', height = 8, label, testID }: { value: number; tone?: BarTone; height?: 6 | 8 | 10; label?: string; testID?: string }) {
  const { p } = useUi();
  const pct = Math.round(Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)) * 100);
  const fill = { progress: p.progress, caution: p.cautionBar, danger: p.dangerBar, primary: p.primary, onHero: p.heroAccent }[tone];
  const a11y = label
    ? ({ accessible: true, accessibilityRole: 'progressbar', accessibilityLabel: label, accessibilityValue: { min: 0, max: 100, now: pct } } as const)
    : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const);
  return (
    <View testID={testID} {...a11y} style={{ height, borderRadius: Radii.pill, overflow: 'hidden', backgroundColor: tone === 'onHero' ? undefined : p.surfaceTonal }}>
      {tone === 'onHero' && <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: p.onHero, opacity: 0.14 }} />}
      <View testID={testID ? `${testID}.fill` : undefined} style={{ height, width: `${pct}%`, backgroundColor: fill, borderRadius: Radii.pill }} />
    </View>
  );
}

/** The four icon-chip tones (home plan H1): brand identity, good, needs attention, not set up yet. */
export type ChipTone = 'brand' | 'positive' | 'warning' | 'neutral';

export function chipColors(p: Palette, tone: ChipTone): { fg: string; bg: string } {
  switch (tone) {
    case 'positive':
      // D-094: good news shares the brand green, so it is the solid version of the brand chip.
      return { fg: p.onPrimary, bg: p.primary };
    case 'warning':
      return { fg: p.warning, bg: p.warningContainer };
    case 'neutral':
      return { fg: p.onSurfaceMuted, bg: p.surfaceTonal };
    default:
      return { fg: p.primary, bg: p.primaryContainer };
  }
}

/**
 * An icon in a tinted circle, in one of four tones only, so a grid of tiles
 * reads as one family instead of a rainbow. Decorative: the tile's words carry
 * the meaning, never the colour alone.
 */
export function IconChip({ icon, tone = 'brand', size = 40, testID }: { icon: IconName; tone?: ChipTone; size?: number; testID?: string }) {
  const { p } = useUi();
  const c = chipColors(p, tone);
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} size={Math.round(size * 0.55)} color={c.fg} />
    </View>
  );
}

/** Progress bar that always states its value in text (never colour alone). */
export function LabeledProgress({ value, label, trailing, budget = false }: { value: number; label: string; trailing?: string; budget?: boolean }) {
  const { p, s, say } = useUi();
  const over = budget && value > 1;
  const near = budget && !over && value >= 0.8;
  // Long trailing text (e.g. "350.000 ر.ع. من 360.000 ر.ع.") goes on its own line so amounts never break mid-way.
  const stacked = (trailing?.length ?? 0) > 16;
  const trailingText = trailing ? (
    <T variant="small" color={over ? p.negative : p.onSurfaceMuted}>
      {trailing}
    </T>
  ) : null;
  return (
    <View accessible accessibilityLabel={say([label, trailing].filter(Boolean).join(s.listSep))} style={{ gap: Space.xs }}>
      <Row style={{ alignItems: 'flex-start' }}>
        {over && <Icon name="warning" size={IconSize.md} color={p.negative} />}
        <View style={{ flex: 1 }}>
          <T>{label}</T>
          {stacked && trailingText}
        </View>
        {!stacked && trailingText && <View style={{ flexShrink: 0 }}>{trailingText}</View>}
      </Row>
      <ProgressBar value={value} tone={over ? 'danger' : near ? 'caution' : 'progress'} />
    </View>
  );
}

/** "Label ..... value" that wraps the value below at large text sizes. */
export function TotalRow({ label, value, testID }: { label: string; value: string; testID?: string }) {
  const { say } = useUi();
  return (
    <View accessible accessibilityLabel={say(`${label}: ${value}`)} testID={testID} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: Space.sm }}>
      <T>{label}</T>
      <T variant="subtitle">
        {value}
      </T>
    </View>
  );
}

/** Category icon in its own tinted badge (colour + icon, never colour alone). */
export function CategoryBadge({ category, size = 40 }: { category: Category | undefined; size?: number }) {
  const { p } = useUi();
  const tone = iconTone(p);
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: Radii.sm, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={category ? categoryIcon(category) : 'catOther'} size={Math.round(size * 0.55)} color={tone.fg} />
    </View>
  );
}

/** Brand hero panel (deep green, gold rule) — the same look on every screen that opens with a summary. */
export function HeroPanel({ children, testID }: { children: ReactNode; testID?: string }) {
  const { p } = useUi();
  const g = glassOf(p);
  // The glow sits on an outer view: iOS clips a shadow drawn by a view that clips its content.
  return (
    <View style={{ borderRadius: Radii.lg, backgroundColor: p.hero, ...g.heroGlow }}>
      <View testID={testID} style={{ backgroundColor: p.hero, borderRadius: Radii.lg, padding: Space.xl, gap: Space.sm, overflow: 'hidden', borderWidth: 1, borderColor: g.heroRim, borderTopColor: g.heroRimTop }}>
        <HeroSheen />
        <View style={{ position: 'absolute', top: 0, start: Space.xl, end: Space.xl, height: 2, backgroundColor: p.brandGold, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
        {children}
      </View>
    </View>
  );
}

export type Status = 'good' | 'opportunity' | 'needsData';
const STATUS_ICONS: Record<Status, IconName> = { good: 'success', opportunity: 'tip', needsData: 'info' };

/** Status pill (icon + word, never colour alone) used by principles and investing readiness. */
export function StatusChip({ status, testID }: { status: Status; testID?: string }) {
  const { p, s } = useUi();
  // An opportunity is good news to act on: gold (value), never the warning colour.
  const color = status === 'good' ? p.positive : status === 'opportunity' ? p.accentText : p.textSubtle;
  return (
    <Row gap={Space.xs} style={{ borderWidth: 1, borderColor: color, borderRadius: Radii.pill, paddingHorizontal: Space.sm, paddingVertical: Space.xxs }}>
      <Icon name={STATUS_ICONS[status]} size={IconSize.xs} color={color} />
      <T variant="small" color={color} testID={testID}>
        {s.principleStatus[status]}
      </T>
    </Row>
  );
}
