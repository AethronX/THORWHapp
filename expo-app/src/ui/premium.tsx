/**
 * D-216/D-217: the fintech design system's components, shared by the six main screens.
 * D-217: one flat card (no shadow), one figure, one badge, one section label, one time-range control.
 * D-216: the trading-app look, shared by the tabs. One quiet card (white, one hairline, a soft
 * shadow); the screen's figure big, in tabular digits, with its change in a coloured pill under
 * it (green when it is good news, red when it is not, whichever way the number moved); lists as
 * a watchlist (a badge, the name and one line under it, the figure on the other side). Colours
 * come from the detailed home's palette (D-213), whose ink-on-tile pairs are checked for AA.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useUi } from './AppContext';
import { Amount, AnimatedFigure } from './amount';
import { Icon, Row, T } from './components';
import type { IconName } from './icons';
import { GlassCard, GlassNavigation } from './glass';
import { Fin, Fonts, IconSize, Radii, richColors, Size, Space } from './theme';

/** A share as «12.4%», cut (not rounded) to one decimal, isolated so it reads the same in Arabic. */
export const pct1 = (x: number) => `‎${(Math.floor(Math.max(0, x) * 1000) / 10).toFixed(1)}%‎`;

/** good: green; bad: red; gold: the saved/attention ink; neutral: grey. */
export type Tone = 'good' | 'bad' | 'gold' | 'neutral';

export function toneColors(isDark: boolean, tone: Tone, muted: string) {
  const k = richColors(isDark);
  switch (tone) {
    case 'good':
      return { ink: k.inkIncome, bg: k.tileIncome, circle: k.circleIncome };
    case 'bad':
      return { ink: k.inkExpense, bg: k.tileExpense, circle: k.circleExpense };
    case 'gold':
      return { ink: k.inkSaved, bg: k.tileSaved, circle: k.circleSaved };
    default:
      return { ink: muted, bg: k.rowPill, circle: k.iconMint };
  }
}

/**
 * D-218: the five kinds of card, one shape (white, radius 20, one hairline, no shadow) and
 * different insides:
 * - `hero`: a screen's main figure — more room around it.
 * - `plain`: a block of content (the default).
 * - `list`: rows edge to edge, each row bringing its own height.
 * - `chart`: a chart running to the card's edges, its labels inset.
 * A stat card is `MetricTile`; an alert is `AlertCard`.
 */
export type PanelKind = 'hero' | 'plain' | 'list' | 'chart';
const PANEL: Record<PanelKind, ViewStyle> = {
  hero: { padding: Fin.heroPad, gap: Fin.gap + 4 },
  plain: { padding: Fin.pad, gap: Fin.gap },
  list: { paddingHorizontal: Fin.pad, paddingVertical: Space.xs, gap: 0 },
  chart: { paddingVertical: Fin.pad, paddingHorizontal: 0, gap: Fin.gap },
};
export function Panel({ children, testID, style, kind = 'plain', pad }: { children: ReactNode; testID?: string; style?: StyleProp<ViewStyle>; kind?: PanelKind; pad?: number }) {
  // D-231: every panel is a GlassCard (solid when the phone asks to reduce transparency); only the `hero` panel — the screen's main figure — carries a blur layer.
  return (
    <GlassCard testID={testID} level={kind === 'hero' ? 'hero' : 'card'} style={[PANEL[kind], pad != null ? { padding: pad } : null, style]}>
      {children}
    </GlassCard>
  );
}

/** Inside a `chart` card: content (a figure, a legend, the range tabs) inset to the card's padding. */
export function Inset({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View testID={testID} style={[{ paddingHorizontal: Fin.pad }, style]}>
      {children}
    </View>
  );
}

/** A group's name outside its card, with an optional link on the other side (D-217). */
export function SectionLabel({ title, action, onAction, actionID, testID, value }: { title: string; action?: string; onAction?: () => void; actionID?: string; testID?: string; /** D-218: a group's total, on the other side. */ value?: string }) {
  const { p } = useUi();
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: Space.sm }} testID={testID}>
      <View accessibilityRole="header" style={{ flex: 1 }}>
        <T variant="subtitle" style={{ fontFamily: Fonts.bold }}>
          {title}
        </T>
      </View>
      {value != null && !action ? <Amount text={value} size="small" muted /> : null}
      {action && onAction ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={10} testID={actionID}>
          <T variant="label" color={p.primary}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </Row>
  );
}

/**
 * A secondary figure: what it is, the amount, and an optional line under it (D-217). It sits on
 * the same white card as everything else — no tinted block; only the figure takes the tone's colour.
 */
/**
 * D-242: THE stat tile — one Bento cell for every peer figure in the app (Home, Budgets, Analytics).
 * Optional icon, optional tap (the whole tile is the button), `compact` drops the sub-line,
 * `negative` paints the figure red. Equal tiles in a row stretch to the same height.
 */
export function GlassStatCard({ label, value, tone = 'neutral', sub, testID, valueID, icon, onPress, a11y, compact = false, negative = false, solid = false }: { label: string; value: string; tone?: Tone; sub?: string; testID?: string; valueID?: string; icon?: IconName; onPress?: () => void; a11y?: string; compact?: boolean; negative?: boolean; /** Opaque pane: over a saturated band, glass reads muddy (D-243). */ solid?: boolean }) {
  const { p, say } = useUi();
  const c = toneColors(p.dark, negative ? 'bad' : tone, p.onSurface);
  const label11y = a11y ?? say(`${label}: ${value}${sub ? `. ${sub}` : ''}`);
  const body = (
    <GlassCard level="stat" testID={onPress ? undefined : testID} gap={Space.xxs} accessibilityLabel={onPress ? undefined : label11y} style={[{ flex: 1, minWidth: 140, alignSelf: 'stretch' }, solid && { backgroundColor: p.surface }]}>
      <Row gap={Space.xs}>
        {icon ? <Icon name={icon} size={IconSize.sm} color={p.primary} /> : null}
        <T variant="small" muted numberOfLines={2} style={{ flexShrink: 1 }}>
          {label}
        </T>
      </Row>
      <Amount text={value} size="section" testID={valueID} color={tone === 'neutral' && !negative ? undefined : c.ink} />
      {sub && !compact ? (
        <T variant="small" muted numberOfLines={2}>
          {sub}
        </T>
      ) : null}
    </GlassCard>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label11y} testID={testID} onPress={onPress} style={({ pressed }) => ({ flex: 1, minWidth: 140, alignSelf: 'stretch', opacity: pressed ? 0.85 : 1 })}>
      {body}
    </Pressable>
  );
}
/** The same card under its old name. */
export const MetricTile = GlassStatCard;

/** The time-range control (TradingView/Robinhood): equal segments, the chosen one filled in the brand colour (D-217). */
export function RangeTabs<V extends string>({ value, options, onChange, testID }: { value: V; options: readonly (readonly [V, string])[]; onChange: (v: V) => void; testID?: string }) {
  const { p } = useUi();
  return (
    <GlassNavigation testID={testID} accessibilityRole="tablist">
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Pressable
            key={v}
            testID={testID ? `${testID}.${v}` : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(v)}
            hitSlop={4}
            style={{ flex: 1, minHeight: Size.segment, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, backgroundColor: on ? p.primary : 'transparent' }}
          >
            <T variant="small" color={on ? p.onPrimary : p.onSurfaceMuted} numberOfLines={1} style={{ fontFamily: on ? Fonts.bold : Fonts.medium }}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </GlassNavigation>
  );
}

/** A small rounded pill: a change, a share, a state. Colour is never the only cue: the text says it. */
export function Pill({ text, tone, testID }: { text: string; tone: Tone; testID?: string }) {
  const { p } = useUi();
  const c = toneColors(p.dark, tone, p.onSurfaceMuted);
  return (
    <View testID={testID} style={{ backgroundColor: c.bg, borderRadius: Radii.pill, paddingHorizontal: Space.sm, paddingVertical: 1, alignSelf: 'flex-start' }}>
      <T variant="small" color={c.ink} numberOfLines={1} style={{ fontFamily: Fonts.bold, fontSize: 13, lineHeight: 20, fontVariant: ['tabular-nums'] }}>
        {text}
      </T>
    </View>
  );
}

/**
 * «▲ 12.4%» and what it is measured against. D-218: coloured words, no pill (Robinhood); the arrow
 * says the direction, so the colour is never the only cue.
 */
export function Delta({ up, fraction, good, note, testID }: { up: boolean; fraction: number; good: boolean; note?: string; testID?: string }) {
  const { p } = useUi();
  const c = toneColors(p.dark, good ? 'good' : 'bad', p.onSurfaceMuted);
  return (
    <Row gap={Space.sm} testID={testID} style={{ flexWrap: 'wrap' }}>
      {/* D-241: a real icon from the one icon set, not a text glyph (▲▼ render differently per font). */}
      <Row gap={Space.xxs}>
        <Icon name={up ? 'arrowUp' : 'arrowDown'} size={IconSize.sm} color={c.ink} />
        <T variant="label" color={c.ink} style={{ fontFamily: Fonts.bold, fontVariant: ['tabular-nums'] }}>
          {pct1(fraction)}
        </T>
      </Row>
      {note ? (
        <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
          {note}
        </T>
      ) : null}
    </Row>
  );
}

/**
 * A screen's figure: what it is, the amount big, and a line under it (usually a Delta). D-217: the
 * caption is plain text — no coloured circle — so the figure is the one thing the eye lands on.
 * `icon` and `tone` are kept for callers; the colour, when it matters, is passed as `color`.
 */
export function Ticker({ caption, minor, below, color, testID }: { caption: string; minor: number; icon?: IconName; tone?: Tone; below?: ReactNode; color?: string; testID?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <T variant="small" muted numberOfLines={1}>
        {caption}
      </T>
      <AnimatedFigure minor={minor} size="hero" color={color} testID={testID} />
      {below ? <View style={{ minHeight: 22, justifyContent: 'center' }}>{below}</View> : null}
    </View>
  );
}

/** The badge at the start of a watchlist row: an icon on the mint square. */
export function RowBadge({ icon, tone = 'neutral' }: { icon: IconName; tone?: Tone }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  const c = toneColors(p.dark, tone, p.onSurfaceMuted);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: Fin.badge, height: Fin.badge, borderRadius: Fin.badgeRadius, backgroundColor: tone === 'neutral' ? k.iconMint : c.circle, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={IconSize.md} color={tone === 'neutral' ? k.onIconMint : c.ink} weight="duotone" />
    </View>
  );
}

/**
 * One line of a watchlist: badge, the name and a line under it, the figure on the other
 * side with a pill or a word under it, and anything else (a bar, a note) below. A hairline
 * divides it from the row before it, inset past the badge.
 */
export function WatchRow({ badge, title, sub, value, valueColor, under, children, onPress, divider, testID, label, hint }: { badge: ReactNode; title: string; sub?: ReactNode; value?: string; valueColor?: string; under?: ReactNode; children?: ReactNode; onPress?: () => void; divider?: boolean; testID?: string; label?: string; hint?: string }) {
  const { p, rtl, say } = useUi();
  const body = (
    <View style={{ gap: Space.sm }}>
      <Row gap={Space.md} style={{ alignItems: 'center' }}>
        {badge}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="subtitle" numberOfLines={1}>
            {title}
          </T>
          {typeof sub === 'string' ? (
            <T variant="small" muted numberOfLines={2}>
              {sub}
            </T>
          ) : (
            sub
          )}
        </View>
        {value != null || under ? (
          <View style={{ alignItems: rtl ? 'flex-start' : 'flex-end', gap: 2, flexShrink: 0 }}>
            {value != null ? <Amount text={value} size="row" color={valueColor} fit={false} /> : null}
            {under}
          </View>
        ) : null}
      </Row>
      {children}
    </View>
  );
  const line = divider ? <View style={{ position: 'absolute', top: 0, height: StyleSheet.hairlineWidth, backgroundColor: p.outline, ...(rtl ? { right: Fin.badge + Space.md, left: 0 } : { left: Fin.badge + Space.md, right: 0 }) }} /> : null;
  // D-218: one row height everywhere (64), however many lines the row has.
  const pad = { paddingVertical: Space.md, minHeight: Fin.row, justifyContent: 'center' as const };
  if (!onPress)
    return (
      <View testID={testID} accessible={label != null} accessibilityLabel={label ? say(label) : undefined} style={pad}>
        {line}
        {body}
      </View>
    );
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label ? say(label) : undefined} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [pad, { opacity: pressed ? 0.6 : 1 }]}>
      {line}
      {body}
    </Pressable>
  );
}

/**
 * D-218: a state in words with its icon — «قريبة من الحد», «متجاوزة» — so a budget's state never
 * rests on colour alone. Only states that need attention get one; a row that is fine has none.
 */
export function StatusTag({ text, tone, icon, testID }: { text: string; tone: Tone; icon: IconName; testID?: string }) {
  const { p } = useUi();
  const c = toneColors(p.dark, tone, p.onSurfaceMuted);
  return (
    <Row gap={4} testID={testID} style={{ backgroundColor: c.bg, borderRadius: Radii.pill, paddingHorizontal: Space.sm, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Icon name={icon} size={IconSize.xs} color={c.ink} weight="regular" />
      <T variant="small" color={c.ink} numberOfLines={1} style={{ fontFamily: Fonts.medium, fontSize: 13, lineHeight: 18 }}>
        {text}
      </T>
    </Row>
  );
}

/** D-218: the alert card — an icon on its tint, a title, one line, and an optional action under it. */
export function AlertCard({ icon, tone, title, body, children, testID }: { icon: IconName; tone: Tone; title: string; body?: string; children?: ReactNode; testID?: string }) {
  return (
    <Panel testID={testID}>
      <Row gap={Space.md} style={{ alignItems: 'flex-start' }}>
        <RowBadge icon={icon} tone={tone} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="subtitle">{title}</T>
          {body ? (
            <T variant="small" muted>
              {body}
            </T>
          ) : null}
        </View>
      </Row>
      {children}
    </Panel>
  );
}
