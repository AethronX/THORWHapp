/** States and feedback: empty, loading, month switcher, confirm and guarded actions. */
import { ReactNode } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { cycleEndDay, cycleOf, cycleStartDay } from '../../core/cycle';
import { addMonths } from '../../core/dates';
import { useAppState, useController, useUi } from '../AppContext';
import { formatDayShort, formatMonth, hijriMonthLabel } from '../format';
import { IconName } from '../icons';
import { Radii, Space, withAlpha, Fixed } from '../theme';
import { Icon, T } from './Text';
import { Card, Row } from './Layout';
import { Button, IconButton } from './Buttons';

/** Empty list/state: icon, what's missing, and (ideally) the action that fills it. `compact` inside cards. */
export function EmptyState({ icon, title, body, action, compact = false, testID }: { icon: IconName; title: string; body?: string; action?: ReactNode; compact?: boolean; testID?: string }) {
  const { p } = useUi();
  const size = compact ? 48 : 64;
  return (
    <View testID={testID} style={{ alignItems: 'center', padding: compact ? Space.md : Space.xxl, gap: compact ? Space.sm : Space.md }}>
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: p.primaryContainer, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name={icon} size={size / 2} color={p.onPrimaryContainer} />
      </View>
      <T variant={compact ? 'body' : 'subtitle'} center>
        {title}
      </T>
      {body ? (
        <T muted center>
          {body}
        </T>
      ) : null}
      {action}
    </View>
  );
}

export function Loading() {
  const { p } = useUi();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: p.background }}>
      <ActivityIndicator color={p.primary} size="large" />
    </View>
  );
}

/** ‹ October 2026 › — arrows follow the reading direction. */
export function MonthSwitcher({ compact = false, onHero = false }: { compact?: boolean; onHero?: boolean } = {}) {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const cs = st.cycleStart;
  const nowMonth = cycleOf(st.today, cs);
  const isCurrent = st.month.year === nowMonth.year && st.month.month === nowMonth.month;
  // A financial month that starts on payday is named by its dates («25 ديسمبر – 24 يناير»), not by one month (D-176).
  const label = cs === 1 ? formatMonth(st.month, st.locale) : `${formatDayShort(cycleStartDay(st.month, cs), st.locale)} – ${formatDayShort(cycleEndDay(st.month, cs), st.locale)}`;
  const hijri = cs === 1 ? hijriMonthLabel(st.month, st.locale) : null;
  if (compact) {
    // A pill for a screen header: the month and its arrows, nothing else (the Hijri month goes under the title).
    return (
      // H2: the pill hugs its content (compact arrows), so the title side keeps room for the Hijri line.
      // D-205: on the green header the pill is a quiet tint, not a white slab that competes with the number.
      <Row gap={0} style={{ flexShrink: 0, backgroundColor: onHero ? withAlpha(Fixed.white, 0.12) : p.surface, borderRadius: Radii.pill, borderWidth: onHero ? 0 : StyleSheet.hairlineWidth, borderColor: p.outline, paddingHorizontal: Space.xxs }}>
        <IconButton compact testID="month.prev" icon="back" label={s.prevMonth} color={onHero ? p.onHero : undefined} weight={onHero ? 'regular' : undefined} onPress={() => runGuarded(() => c.setMonth(addMonths(st.month, -1)), s.errLoad)} />
        <T variant="small" color={onHero ? p.onHero : undefined} testID="month.label">
          {label}
        </T>
        <IconButton compact testID="month.next" icon="forward" label={s.nextMonth} color={onHero ? p.onHero : undefined} weight={onHero ? 'regular' : undefined} disabled={isCurrent} onPress={() => runGuarded(() => c.setMonth(addMonths(st.month, 1)), s.errLoad)} />
      </Row>
    );
  }
  return (
    <Row style={{ justifyContent: 'center' }}>
      <IconButton testID="month.prev" icon="back" label={s.prevMonth} onPress={() => runGuarded(() => c.setMonth(addMonths(st.month, -1)), s.errLoad)} />
      <View style={{ flexShrink: 1 }}>
        <T variant="subtitle" center testID="month.label">
          {label}
        </T>
        {/* The Hijri month underneath, when the device can produce it (D-055):
            many users live by it, and nothing here depends on it being there. */}
        {hijri && (
          <T variant="small" muted center testID="month.hijri">
            {hijri}
          </T>
        )}
      </View>
      <IconButton testID="month.next" icon="forward" label={s.nextMonth} disabled={isCurrent} onPress={() => runGuarded(() => c.setMonth(addMonths(st.month, 1)), s.errLoad)} />
    </Row>
  );
}

// -- dialogs & guarded actions -------------------------------------------------

export function confirm(opts: { title: string; body?: string; confirmLabel: string; cancelLabel: string; destructive?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      opts.title,
      opts.body,
      [
        { text: opts.cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/**
 * Runs a mutation; on failure shows a generic message. The error payload is
 * never logged (it may contain amounts). Returns true on success.
 */
export async function runGuarded(op: () => Promise<unknown>, errorText: string): Promise<boolean> {
  try {
    await op();
    return true;
  } catch {
    Alert.alert(errorText);
    return false;
  }
}

/** Shown by current-month tools (principles, investing) while a past month is being viewed. */
export function CurrentMonthOnly() {
  const st = useAppState();
  const c = useController();
  const { s } = useUi();
  return (
    <Card testID="currentMonthOnly">
      <T>{s.currentMonthOnly(formatMonth(st.month, st.locale))}</T>
      <Button label={s.goToCurrentMonth} onPress={() => runGuarded(() => c.setMonth(cycleOf(st.today, st.cycleStart)), s.errLoad)} testID="currentMonthOnly.go" />
    </Card>
  );
}
