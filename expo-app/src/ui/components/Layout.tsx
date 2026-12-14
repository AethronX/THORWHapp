/** Layout blocks: rows, section titles and headers and cards. */
import { ReactNode } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppState, useUi } from '../AppContext';
import { hijriMonthLabel } from '../format';
import { GlassCard } from '../glass';
import { Fin, Fonts, MIN_TAP, Space } from '../theme';
import { T } from './Text';
import { MonthSwitcher } from './Feedback';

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
export function ScreenHeader({ title, month = true, action, onHero = false, hijri: showHijri = true, large = false }: { title: string; month?: boolean; action?: ReactNode; onHero?: boolean; hijri?: boolean; /** D-217: the tabs' large title (28 bold, charcoal). */ large?: boolean }) {
  const st = useAppState();
  const { p } = useUi();
  const insets = useSafeAreaInsets();
  const hijri = month && showHijri ? hijriMonthLabel(st.month, st.locale) : null;
  return (
    <Row style={{ justifyContent: 'space-between', paddingTop: insets.top, minHeight: MIN_TAP + insets.top }}>
      <View style={{ flex: 1, minWidth: 0 }} accessibilityRole="header">
        <T variant="headline" fit={large} color={onHero ? p.onHero : undefined} style={large ? { fontFamily: Fonts.bold, fontSize: 28, lineHeight: 38 } : undefined}>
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
      {/* D-237: a header with both the month switcher and an action shows both (the simple home lost its profile door, so settings were unreachable). */}
      {month && action ? (
        <Row gap={Space.sm}>
          <MonthSwitcher compact onHero={onHero} />
          {action}
        </Row>
      ) : month ? (
        <MonthSwitcher compact onHero={onHero} />
      ) : (
        action
      )}
    </Row>
  );
}

/**
 * A band title on the canvas (not inside a card), larger than card titles, so
 * a screen reads as a few named parts instead of a wall of equal cards (D-064).
 */
export function SectionHeader({ title, sub, action, testID }: { title: string; sub?: ReactNode; action?: ReactNode; testID?: string }) {
  // The title and its action share one row; the sub-line sits under it. A long sub-line used to push the title off its edge on a real phone.
  return (
    <View testID={testID} style={{ marginTop: Space.sm, gap: Space.xxs }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <View accessibilityRole="header" style={{ flex: 1 }}>
          <T variant="title">{title}</T>
        </View>
        {action}
      </Row>
      {sub}
    </View>
  );
}

/**
 * The two container styles (home plan H3):
 * - `surface` (default): white card, hairline, soft shadow. Everything that is content.
 * - `tonal`: filled brand-tint panel, no line, no shadow. The one thing to act on now.
 * Five different card looks on one screen read as noise; two read as a rhythm.
 */
export function Card({ title, action, children, style, testID, variant = 'surface' }: { title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; variant?: 'surface' | 'tonal' }) {
  const { p } = useUi();
  const head =
    title != null ? (
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }} accessibilityRole="header">
          <T variant="subtitle" style={{ fontFamily: Fonts.bold }}>
            {title}
          </T>
        </View>
        {action}
      </Row>
    ) : null;
  // D-231: `surface` is a GlassCard (translucent pane, glass hairline, ambient shadow); `tonal` stays the filled brand panel.
  if (variant === 'surface') {
    return (
      <GlassCard testID={testID} style={style}>
        {head}
        {children}
      </GlassCard>
    );
  }
  return (
    <View testID={testID} style={[{ borderRadius: Fin.radius, padding: Fin.pad, gap: Fin.gap, backgroundColor: p.primaryContainer }, style]}>
      {head}
      {children}
    </View>
  );
}

// -- buttons ------------------------------------------------------------------
