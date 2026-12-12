/**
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
import { Fixed, Fonts, IconSize, Radii, richColors, Space } from './theme';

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

/** The card every tab is built from (the detailed home's card, D-213). */
export function Panel({ children, testID, style, pad = Space.lg }: { children: ReactNode; testID?: string; style?: StyleProp<ViewStyle>; pad?: number }) {
  const { p } = useUi();
  const k = richColors(p.dark);
  return (
    <View
      testID={testID}
      style={[
        { backgroundColor: k.cardTop, borderRadius: 24, borderWidth: 1, borderColor: k.cardBorder, padding: pad, gap: Space.md, shadowColor: Fixed.black, shadowOpacity: p.dark ? 0 : 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
        style,
      ]}
    >
      {children}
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

/** A screen's figure: what it is (with its icon), the amount big, and a line under it (usually a Delta). */
export function Ticker({ caption, minor, icon, tone = 'neutral', below, color, testID }: { caption: string; minor: number; icon?: IconName; tone?: Tone; below?: ReactNode; color?: string; testID?: string }) {
  const { p } = useUi();
  const c = toneColors(p.dark, tone, p.primary);
  return (
    <View style={{ gap: 2 }}>
      <Row gap={Space.sm}>
        {icon ? (
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.circle, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={icon} size={IconSize.sm} color={tone === 'neutral' ? richColors(p.dark).onIconMint : c.ink} weight="duotone" />
          </View>
        ) : null}
        <T variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>
          {caption}
        </T>
      </Row>
      <AnimatedAmount minor={minor} variant="display" fit color={color} testID={testID} style={{ fontFamily: Fonts.bold, fontSize: 36, lineHeight: 48 }} />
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
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: tone === 'neutral' ? k.iconMint : c.circle, alignItems: 'center', justifyContent: 'center' }}>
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
  const line = divider ? <View style={{ position: 'absolute', top: 0, height: StyleSheet.hairlineWidth, backgroundColor: p.outline, ...(rtl ? { right: 40 + Space.md, left: 0 } : { left: 40 + Space.md, right: 0 }) }} /> : null;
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
