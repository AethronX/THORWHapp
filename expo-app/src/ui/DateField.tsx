import { useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addMonths, compareDays, Day, dayKey, daysInMonth, monthOf, sameMonth, YearMonth } from '../core/dates';
import { useAppState, useUi } from './AppContext';
import { Icon, T } from './components';
import { liquidGlass } from './components/Buttons';
import { haptic } from './feedback';
import { formatDate, formatMonth } from './format';
import { GlassSheen, useReduceTransparency } from './glass';
import { PressScale, useReducedMotion } from './motion';
import { glassOf, IconSize, MIN_TAP, Radii, Space, withAlpha } from './theme';

/** A one-tap date the sheet offers above the grid (e.g. «أمس»). */
export interface DateShortcut {
  label: string;
  day: Day;
}

const SHEET_MAX = 440;
const CELL = 46;

/**
 * Calendar-day picker (values are `Day`s, never time-zoned Dates).
 *
 * D-144: a field that opens a bottom sheet with a month grid, instead of the
 * platform picker. It is the same on iOS, Android and Expo Go, follows the
 * app's theme and reading direction, and has no native dependency.
 *  - tap a day = done (the sheet slides away);
 *  - swipe or the arrows move between months, never past `min`/`max`;
 *  - today is ringed, the chosen day filled, days outside the range dimmed;
 *  - `marked` puts a dot under days that already have something (e.g. expenses);
 *  - `shortcuts` are the usual answers one tap away.
 */
export function DateField({
  label,
  value,
  onChange,
  min,
  max,
  marked,
  shortcuts,
  testID,
}: {
  label: string;
  value: Day;
  onChange: (d: Day) => void;
  min?: Day;
  max?: Day;
  /** `dayKey`s that get a dot. */
  marked?: ReadonlySet<string>;
  shortcuts?: readonly DateShortcut[];
  testID?: string;
}) {
  const st = useAppState();
  const { p } = useUi();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDate(value, st.locale)}`}
        onPress={() => {
          haptic.tap();
          setOpen(true);
        }}
        style={{ minHeight: MIN_TAP, flexDirection: 'row', alignItems: 'center', gap: Space.md, borderWidth: 1, borderColor: p.borderStrong, borderRadius: Radii.md, paddingHorizontal: Space.md, backgroundColor: p.surface }}
      >
        <Icon name="calendar" color={p.onSurfaceMuted} />
        <View style={{ flex: 1 }}>
          <T variant="small" muted>
            {label}
          </T>
          <T>{formatDate(value, st.locale)}</T>
        </View>
        <Icon name="edit" size={IconSize.md} color={p.onSurfaceMuted} />
      </Pressable>
      {open && <CalendarSheet title={label} value={value} min={min} max={max} marked={marked} shortcuts={shortcuts} testID={testID} onPick={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

export function CalendarSheet({
  title,
  value,
  min,
  max,
  marked,
  shortcuts,
  testID,
  onPick,
  onClose,
}: {
  title: string;
  value: Day;
  min?: Day;
  max?: Day;
  marked?: ReadonlySet<string>;
  shortcuts?: readonly DateShortcut[];
  testID?: string;
  onPick: (d: Day) => void;
  onClose: () => void;
}) {
  const st = useAppState();
  const { p, s, rtl } = useUi();
  const insets = useSafeAreaInsets();
  const id = testID ?? 'date';

  const [view, setView] = useState<YearMonth>(() => monthOf(value));
  const minMonth = min ? monthOf(min) : null;
  const maxMonth = max ? monthOf(max) : null;
  const canPrev = !minMonth || compareMonths(view, minMonth) > 0;
  const canNext = !maxMonth || compareMonths(view, maxMonth) < 0;

  // Sheet slide + backdrop fade; the grid nudges sideways when the month changes.
  const [enter] = useState(() => new Animated.Value(0));
  const [nudge] = useState(() => new Animated.Value(0));
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: reducedMotion ? 0 : 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter, reducedMotion]);

  const closing = useRef(false);
  const close = (after?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(enter, { toValue: 0, duration: reducedMotion ? 0 : 190, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      onClose();
      after?.();
    });
  };
  const pick = (d: Day) => {
    haptic.tick();
    onPick(d);
    close();
  };

  /** `dir` +1 = later month. The grid enters from the side the new month lies on. */
  const go = (dir: 1 | -1) => {
    if ((dir === 1 && !canNext) || (dir === -1 && !canPrev)) return;
    haptic.tick();
    setView((v) => addMonths(v, dir));
    nudge.setValue((rtl ? -dir : dir) * -28);
    Animated.timing(nudge, { toValue: 0, duration: reducedMotion ? 0 : 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  };

  // Swipe: in a right-to-left layout earlier months lie to the right.
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_e, g) => {
      if (Math.abs(g.dx) <= 48) return;
      const toRight = g.dx > 0;
      go(rtl ? (toRight ? 1 : -1) : toRight ? -1 : 1);
    },
  });

  const today = st.today;
  const inRange = (d: Day) => (!min || compareDays(d, min) >= 0) && (!max || compareDays(d, max) <= 0);

  const lead = new Date(view.year, view.month - 1, 1).getDay(); // Sunday = 0, as `weekdaysShort`
  const total = daysInMonth(view.year, view.month);
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));

  const offered = (shortcuts ?? []).filter((x) => inRange(x.day));
  const bottom = Math.max(insets.bottom, Space.xl);
  const chip = withAlpha(p.dark ? '#FFFFFF' : '#FFFFFF', p.dark ? 0.1 : 0.7);
  const glow = { shadowColor: p.primary, shadowOpacity: p.dark ? 0.55 : 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 } as const;
  const prevIcon = rtl ? 'forward' : 'back';
  const nextIcon = rtl ? 'back' : 'forward';

  const arrow = (dir: 1 | -1, enabled: boolean, icon: 'back' | 'forward', tid: string, a11y: string) => (
    <PressScale
      testID={tid}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={() => go(dir)}
      hitSlop={Space.sm}
      style={{ width: MIN_TAP, height: MIN_TAP, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: enabled ? chip : 'transparent', borderWidth: enabled ? 1 : 0, borderColor: glassOf(p).rim, opacity: enabled ? 1 : 0.35 }}
    >
      <Icon name={icon} size={IconSize.md} color={enabled ? p.onPrimaryContainer : p.onSurfaceMuted} />
    </PressScale>
  );

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => close()}>
      {/* A modal renders outside the app's root view, so it restates the reading direction. */}
      <View style={{ flex: 1, direction: rtl ? 'rtl' : 'ltr', justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: enter, backgroundColor: p.dark ? 'rgba(0,0,0,0.5)' : 'rgba(10,20,16,0.30)' }]}>
          {Platform.OS === 'ios' && <BlurView pointerEvents="none" intensity={24} tint={p.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
          <Pressable testID={`${id}.backdrop`} accessibilityLabel={s.addMenuClose} onPress={() => close()} style={StyleSheet.absoluteFill} />
        </Animated.View>

        <Animated.View
          testID={`${id}.sheet`}
          accessibilityViewIsModal
          style={{
            alignSelf: 'center',
            width: '100%',
            maxWidth: SHEET_MAX,
            borderTopLeftRadius: Radii.xl,
            borderTopRightRadius: Radii.xl,
            overflow: 'hidden',
            borderWidth: 1,
            borderBottomWidth: 0,
            borderColor: glassOf(p).rim,
            borderTopColor: glassOf(p).rimTop,
            transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }],
          }}
        >
          <SheetGlass radius={Radii.xl} />
          <View style={{ paddingTop: Space.sm, paddingHorizontal: Space.lg, paddingBottom: bottom, gap: Space.md }}>
          <View accessible={false} style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: p.borderStrong, opacity: 0.5 }} />

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {arrow(-1, canPrev, prevIcon, `${id}.prev`, s.datePrevMonth)}
            <View style={{ alignItems: 'center' }} accessibilityRole="header">
              <T variant="small" muted>
                {title}
              </T>
              <T variant="headline" testID={`${id}.month`}>
                {formatMonth(view, st.locale)}
              </T>
            </View>
            {arrow(1, canNext, nextIcon, `${id}.next`, s.dateNextMonth)}
          </View>

          {offered.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.xs, justifyContent: 'center' }}>
              {offered.map((x, i) => {
                const on = compareDays(x.day, value) === 0;
                return (
                  <PressScale
                    key={x.label}
                    testID={`${id}.short.${i}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${x.label}: ${formatDate(x.day, st.locale)}`}
                    onPress={() => pick(x.day)}
                    style={{ minHeight: 38, paddingHorizontal: Space.lg, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.primary : chip, borderWidth: 1, borderColor: on ? 'transparent' : glassOf(p).rim, ...(on ? glow : null) }}
                  >
                    <T variant="label" color={on ? p.onPrimary : p.onPrimaryContainer}>
                      {x.label}
                    </T>
                  </PressScale>
                );
              })}
            </View>
          )}

          <View {...pan.panHandlers} accessibilityLabel={formatMonth(view, st.locale)}>
            <View style={{ flexDirection: 'row' }} accessible={false} importantForAccessibility="no-hide-descendants">
              {s.weekdaysShort.map((w, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center', paddingVertical: Space.xs }}>
                  <T variant="small" muted>
                    {w}
                  </T>
                </View>
              ))}
            </View>
            <Animated.View style={{ transform: [{ translateX: nudge }] }} testID={`${id}.grid`}>
              {rows.map((row, r) => (
                <View key={r} style={{ flexDirection: 'row' }}>
                  {row.map((n, c) => {
                    if (n == null) return <View key={c} style={{ flex: 1, height: CELL }} />;
                    const d: Day = { ...view, day: n };
                    const key = dayKey(d);
                    const selected = compareDays(d, value) === 0;
                    const isToday = compareDays(d, today) === 0;
                    const ok = inRange(d);
                    const dot = marked?.has(key) === true;
                    return (
                      <View key={c} style={{ flex: 1, height: CELL, alignItems: 'center', justifyContent: 'center' }}>
                        <Pressable
                          testID={`${id}.day.${key}`}
                          accessibilityRole="button"
                          accessibilityLabel={formatDate(d, st.locale)}
                          accessibilityState={{ selected, disabled: !ok }}
                          disabled={!ok}
                          onPress={() => pick(d)}
                          style={({ pressed }) => ({
                            width: CELL - 6,
                            height: CELL - 6,
                            borderRadius: Radii.pill,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: selected ? p.primary : pressed ? chip : 'transparent',
                            ...(selected ? glow : null),
                            borderWidth: isToday && !selected ? 1.5 : 0,
                            borderColor: p.primary,
                          })}
                        >
                          <T variant="body" color={selected ? p.onPrimary : ok ? p.onSurface : p.textSubtle} style={{ opacity: ok ? 1 : 0.4, fontWeight: selected || isToday ? '700' : '400' }}>
                            {String(n)}
                          </T>
                          {dot && <View style={{ position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: selected ? p.onPrimary : withAlpha(p.primary, 0.8) }} />}
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ))}
            </Animated.View>
          </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const compareMonths = (a: YearMonth, b: YearMonth) => (sameMonth(a, b) ? 0 : a.year !== b.year ? a.year - b.year : a.month - b.month);

/**
 * D-145: the sheet's glass. iOS 26 draws the system's Liquid Glass; older iOS and the web
 * blur what is behind (a real material); Android, which only blurs a named target, gets the
 * same translucent fill without the blur. "Reduce transparency" gives an opaque sheet.
 */
function SheetGlass({ radius }: { radius: number }) {
  const { p } = useUi();
  const reduce = useReduceTransparency();
  const g = glassOf(p);
  const fill = StyleSheet.absoluteFill;
  if (reduce) return <View pointerEvents="none" style={[fill, { backgroundColor: p.surface }]} />;
  if (liquidGlass()) return <GlassView pointerEvents="none" glassEffectStyle="regular" style={fill} />;
  const veil = withAlpha(p.dark ? '#0E1A15' : '#FFFFFF', p.dark ? 0.55 : 0.62);
  const web = Platform.OS === 'web' ? ({ backdropFilter: 'blur(28px) saturate(1.5)' } as object) : null;
  return Platform.OS === 'ios' ? (
    <BlurView pointerEvents="none" intensity={90} tint={p.dark ? 'systemThickMaterialDark' : 'systemUltraThinMaterialLight'} style={[fill, { backgroundColor: veil }]}>
      <GlassSheen radius={radius} />
    </BlurView>
  ) : (
    <View pointerEvents="none" style={[fill, { backgroundColor: veil }, web]}>
      <GlassSheen radius={radius} />
      <View style={[fill, { borderTopLeftRadius: radius, borderTopRightRadius: radius, borderTopWidth: 1, borderColor: g.rimTop }]} />
    </View>
  );
}
