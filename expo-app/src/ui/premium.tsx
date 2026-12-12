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
import { AnimatedAmount, Icon, Row, T } from './components';
import type { IconName } from './icons';
import { Fin, Fonts, IconSize, Radii, richColors, Space } from './theme';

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

/** The card every screen is built from (D-217): white, radius 20, one hairline, no shadow, padding 16. */
export function Panel({ children, testID, style, pad = Fin.pad }: { children: ReactNode; testID?: string; style?: StyleProp<ViewStyle>; pad?: number }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  return <View testID={testID} style={[{ backgroundColor: k.cardTop, borderRadius: Fin.radius, borderWidth: 1, borderColor: k.cardBorder, padding: pad, gap: Fin.gap }, style]}>{children}</View>;
}

/** A group's name outside its card, with an optional link on the other side (D-217). */
export function SectionLabel({ title, action, onAction, actionID, testID }: { title: string; action?: string; onAction?: () => void; actionID?: string; testID?: string }) {
  const { p } = useUi();
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: Space.sm }} testID={testID}>
      <View accessibilityRole="header" style={{ flex: 1 }}>
        <T variant="subtitle" style={{ fontFamily: Fonts.bold }}>
          {title}
        </T>
      </View>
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
export function MetricTile({ label, value, tone = 'neutral', sub, testID, valueID }: { label: string; value: string; tone?: Tone; sub?: string; testID?: string; valueID?: string }) {
  const { p, say } = useUi();
  const k = richColors(p.dark);
  const c = toneColors(p.dark, tone, p.onSurface);
  return (
    <View testID={testID} accessible accessibilityLabel={say(`${label}: ${value}${sub ? `. ${sub}` : ''}`)} style={{ flex: 1, minWidth: 140, backgroundColor: k.cardTop, borderWidth: 1, borderColor: k.cardBorder, borderRadius: Fin.radius, padding: Fin.pad, gap: 2 }}>
      <T variant="small" muted numberOfLines={2}>
        {label}
      </T>
      <T variant="amount" testID={valueID} color={tone === 'neutral' ? undefined : c.ink} style={{ fontFamily: Fonts.bold }} numberOfLines={1} fit>
        {value}
      </T>
      {sub ? (
        <T variant="small" muted numberOfLines={2} style={{ fontSize: 13, lineHeight: 19 }}>
          {sub}
        </T>
      ) : null}
    </View>
  );
}

/** The time-range control (TradingView/Robinhood): equal segments, the chosen one filled in the brand colour (D-217). */
export function RangeTabs<V extends string>({ value, options, onChange, testID }: { value: V; options: readonly (readonly [V, string])[]; onChange: (v: V) => void; testID?: string }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  return (
    <View accessibilityRole="tablist" testID={testID} style={{ flexDirection: 'row', gap: 4, padding: 3, borderRadius: Radii.pill, backgroundColor: k.rowPill }}>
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
            style={{ flex: 1, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, backgroundColor: on ? p.primary : 'transparent' }}
          >
            <T variant="small" color={on ? p.onPrimary : p.onSurfaceMuted} numberOfLines={1} style={{ fontFamily: on ? Fonts.bold : Fonts.medium }}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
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

/** «▲ 12.4%» in a pill and what it is measured against, muted beside it. */
export function Delta({ up, fraction, good, note, testID }: { up: boolean; fraction: number; good: boolean; note?: string; testID?: string }) {
  return (
    <Row gap={Space.sm} testID={testID} style={{ flexWrap: 'wrap' }}>
      <Pill text={`${up ? '▲' : '▼'} ${pct1(fraction)}`} tone={good ? 'good' : 'bad'} />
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
      <AnimatedAmount minor={minor} variant="display" fit color={color} testID={testID} style={{ fontFamily: Fonts.bold, fontSize: Fin.figure, lineHeight: Fin.figureLine }} />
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
            {value != null ? (
              <T variant="amount" color={valueColor} style={{ fontFamily: Fonts.bold }}>
                {value}
              </T>
            ) : null}
            {under}
          </View>
        ) : null}
      </Row>
      {children}
    </View>
  );
  const line = divider ? <View style={{ position: 'absolute', top: 0, height: StyleSheet.hairlineWidth, backgroundColor: p.outline, ...(rtl ? { right: Fin.badge + Space.md, left: 0 } : { left: Fin.badge + Space.md, right: 0 }) }} /> : null;
  const pad = { paddingVertical: Space.md };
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
