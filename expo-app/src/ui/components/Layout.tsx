/** Layout blocks: rows, section titles and headers, cards and footnotes. */
import { ReactNode, useState } from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppState, useUi } from '../AppContext';
import { hijriMonthLabel } from '../format';
import { GlassSheen, useGlassCard } from '../glass';
import { IconSize, MIN_TAP, Radii, Space } from '../theme';
import { Icon, T } from './Text';
import { MonthSwitcher } from './Feedback';

/**
 * D-109: explanation on request. A paragraph that says how a number is worked
 * out, or what a screen is for, is read once — after that it is just more
 * words between the person and their numbers. It folds into one small "ⓘ"
 * line that opens in place. Warnings and disclaimers never use this: they stay
 * in full view.
 */
export function Footnote({ children, label, testID }: { children: ReactNode; label?: string; testID?: string }) {
  const { p, s } = useUi();
  const [open, setOpen] = useState(false);
  return (
    <View testID={testID} style={{ gap: Space.xxs }}>
      <Pressable
        testID={testID ? `${testID}.toggle` : undefined}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={label ?? s.howItWorks}
        hitSlop={Space.sm}
        onPress={() => setOpen((x) => !x)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: Space.xxs, alignSelf: 'flex-start', opacity: pressed ? 0.6 : 1, minHeight: 28 })}
      >
        <Icon name="info" size={IconSize.sm} color={p.textSubtle} weight="regular" />
        <T variant="small" color={p.textSubtle}>
          {open ? s.hideDetails : (label ?? s.howItWorks)}
        </T>
      </Pressable>
      {open && (
        <T variant="small" muted testID={testID}>
          {children}
        </T>
      )}
    </View>
  );
}

export function Row({ children, style, gap = Space.sm, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number; testID?: string }) {
  return (
    <View testID={testID} style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>
      {children}
    </View>
  );
}

/**
 * A heading that splits a long screen into a few labelled groups.
 * Ten unlabelled cards are read as a wall; three named groups are read as
 * three questions, and the reader can skip the ones they did not come for.
 */
export function SectionTitle({ children, testID }: { children: string; testID?: string }) {
  const { p } = useUi();
  return (
    <Row gap={Space.sm} style={{ marginTop: Space.sm }} testID={testID}>
      <View style={{ width: 3, height: 18, borderRadius: 2, backgroundColor: p.brandGold }} />
      <T variant="label" color={p.textSubtle}>
        {children}
      </T>
    </Row>
  );
}

/**
 * A tab's own header (D-064): its title with the Hijri month under it, and the
 * month switcher as a compact pill on the other side. Replaces the navigator's
 * header bar plus a full-width month row, so the screen's main number starts higher.
 */
export function ScreenHeader({ title, month = true, action, onHero = false, hijri: showHijri = true }: { title: string; month?: boolean; action?: ReactNode; onHero?: boolean; hijri?: boolean }) {
  const st = useAppState();
  const { p } = useUi();
  const insets = useSafeAreaInsets();
  const hijri = month && showHijri ? hijriMonthLabel(st.month, st.locale) : null;
  return (
    <Row style={{ justifyContent: 'space-between', paddingTop: insets.top, minHeight: MIN_TAP + insets.top }}>
      <View style={{ flex: 1, minWidth: 0 }} accessibilityRole="header">
        <T variant="headline" color={onHero ? p.onHero : undefined}>
          {title}
        </T>
        {/* The Hijri month (D-055): many users live by it; nothing depends on it being there.
            One line (H2, I7): a two-month span in English ends in a dot rather than wrapping
            under the title; a screen reader still reads the whole text. */}
        {hijri && (
          <T variant="small" muted={!onHero} color={onHero ? p.onHeroMuted : undefined} numberOfLines={1} testID="month.hijri">
            {hijri}
          </T>
        )}
      </View>
      {month ? <MonthSwitcher compact /> : action}
    </Row>
  );
}

/**
 * A band title on the canvas (not inside a card), larger than card titles, so
 * a screen reads as a few named parts instead of a wall of equal cards (D-064).
 */
export function SectionHeader({ title, sub, action, testID }: { title: string; sub?: ReactNode; action?: ReactNode; testID?: string }) {
  return (
    <Row testID={testID} style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: Space.sm }}>
      <View style={{ flex: 1, gap: Space.xxs }}>
        <View accessibilityRole="header">
          <T variant="title">{title}</T>
        </View>
        {sub}
      </View>
      {action}
    </Row>
  );
}

/**
 * The two container styles (home plan H3):
 * - `surface` (default): white card, hairline, soft shadow. Everything that is content.
 * - `tonal`: filled brand-tint panel, no line, no shadow. The one thing to act on now.
 * Five different card looks on one screen read as noise; two read as a rhythm.
 */
export function Card({ title, action, children, style, testID, variant = 'surface' }: { title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; variant?: 'surface' | 'tonal' }) {
  // Clear glass (D-072, D-088); the opaque card when transparency is reduced.
  const look = useGlassCard(variant);
  return (
    <View testID={testID} style={[{ borderRadius: Radii.lg, padding: Space.lg, gap: Space.md, ...look }, style]}>
      <GlassSheen radius={Radii.lg} />
      {title != null && (
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }} accessibilityRole="header">
            <T variant="subtitle">{title}</T>
          </View>
          {action}
        </Row>
      )}
      {children}
    </View>
  );
}

// -- buttons ------------------------------------------------------------------
