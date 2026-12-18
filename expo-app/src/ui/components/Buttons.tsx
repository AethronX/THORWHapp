/** Buttons, icon buttons, the danger zone and the floating add button. */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useUi } from '../AppContext';
import { haptic } from '../feedback';
import { GlassFloatingActionButton, glassLook, liquidGlass, useReduceTransparency } from '../glass';
import { PressScale, useReducedMotion } from '../motion';
import { IconName } from '../icons';
import { Fonts, IconSize, MIN_TAP, Motion, Radii, Size, Space } from '../theme';
import { Icon, T } from './Text';

/** `outlined` is the glass button: a translucent pane with the glass hairline (D-231). */
type ButtonKind = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';

/**
 * Two sizes (D-056). `md` is the default for a real decision; `sm` is for the
 * secondary actions that sit inside a card, where a full-height button shouts
 * louder than the content around it. A small button keeps a 48-point touch
 * target through hitSlop, so it only looks smaller — it is not harder to hit.
 */
export function Button({
  label,
  onPress,
  kind = 'filled',
  icon,
  disabled,
  loading,
  testID,
  style,
  size = 'md',
  accessibilityLabel,
}: {
  label: string;
  /** May return a promise: the button then waits for it (D-076). */
  onPress: () => unknown;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  /** Shows the spinner and blocks presses, for work the screen tracks itself. */
  loading?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'sm';
  /** A fuller spoken label when the visible one is short ("Paid" → who paid whom what). */
  accessibilityLabel?: string;
}) {
  const { p } = useUi();
  const solid = useReduceTransparency();
  /*
   * One press, one action (D-076, as Wise and Revolut do it): while the promise
   * an onPress returns is pending, the button shows a spinner and ignores
   * presses. The ref blocks a second tap that lands before the re-render.
   */
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [pending, setPending] = useState(false);
  const busy = !!loading || pending;
  const press = () => {
    if (inFlight.current || busy) return;
    haptic.tap();
    const r = onPress();
    if (r && typeof (r as Promise<unknown>).then === 'function') {
      inFlight.current = true;
      setPending(true);
      const done = () => {
        inFlight.current = false;
        if (mounted.current) setPending(false);
      };
      (r as Promise<unknown>).then(done, done);
    }
  };
  // Disabled is drawn with its own neutral tokens, not by fading the brand colour (which reads as "light", not "off").
  const bg = disabled && (kind === 'filled' || kind === 'tonal') ? p.disabledContainer : { filled: p.primary, tonal: p.primaryContainer, outlined: 'transparent', text: 'transparent', danger: 'transparent' }[kind];
  const fg = disabled ? p.onDisabled : { filled: p.onPrimary, tonal: p.onPrimaryContainer, outlined: p.primary, text: p.primary, danger: p.negative }[kind];
  const glassBtn = kind === 'outlined' && !disabled ? glassLook(p, 'button', solid) : null;
  const border = disabled && (kind === 'outlined' || kind === 'danger') ? p.outline : kind === 'outlined' ? p.primary : kind === 'danger' ? p.negative : 'transparent';
  const labelStyle = { fontFamily: Fonts.medium };
  const small = size === 'sm';
  // A button with no background needs no barrel of padding around its label.
  const flat = kind === 'text' || kind === 'danger';
  const height = small ? Size.controlSm : Size.control;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={press}
      hitSlop={small ? { top: 4, bottom: 4, left: 4, right: 4 } : undefined}
      style={({ pressed }) => [
        {
          minHeight: height,
          paddingHorizontal: flat ? Space.md : small ? Space.lg : Space.xl - 2,
          borderRadius: Radii.md,
          backgroundColor: kind === 'filled' && pressed ? p.primaryPressed : bg,
          borderWidth: kind === 'outlined' || kind === 'danger' ? 1 : 0,
          borderColor: border,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: small ? Space.xs : Space.sm,
          opacity: !disabled && pressed && kind !== 'filled' ? 0.7 : 1,
          // D-231: the glass button — a translucent pane, a hairline that follows the theme, the brand colour on the label.
          ...(glassBtn ? { backgroundColor: glassBtn.backgroundColor, borderColor: glassBtn.borderColor, borderTopColor: glassBtn.borderTopColor } : null),
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator testID={testID ? `${testID}.busy` : undefined} size="small" color={fg} />
      ) : (
        icon && <Icon name={icon} size={small ? IconSize.md : IconSize.lg} color={fg} />
      )}
      <T variant={small ? 'body' : 'subtitle'} color={fg} center style={labelStyle}>
        {label}
      </T>
    </Pressable>
  );
}

/**
 * Destructive actions sit apart from the main one (D-076, spec §5.4, as in
 * Apple's and Google's own settings): a hairline and space above, alone on
 * their line, never beside "Save".
 */
export function DangerZone({ children, testID }: { children: ReactNode; testID?: string }) {
  const { p } = useUi();
  return (
    <View testID={testID} style={{ marginTop: Space.sm, paddingTop: Space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.outline, alignItems: 'stretch' }}>
      {children}
    </View>
  );
}

/**
 * `compact` (H2): a 36 × 40 pt glyph for tight rows such as the month pill. Its
 * hit slop keeps the touch target at 48 × 48 pt, so only the drawing shrinks.
 */
export function IconButton({ icon, label, onPress, disabled, testID, compact = false, color, weight }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; testID?: string; compact?: boolean; color?: string; weight?: 'duotone' | 'regular' }) {
  const { p } = useUi();
  const w = compact ? 36 : MIN_TAP;
  const h = compact ? 40 : MIN_TAP;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      hitSlop={compact ? { top: (MIN_TAP - h) / 2, bottom: (MIN_TAP - h) / 2, left: (MIN_TAP - w) / 2, right: (MIN_TAP - w) / 2 } : 4}
      style={({ pressed }) => ({ width: w, height: h, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}
    >
      <Icon name={icon} size={compact ? IconSize.lg : undefined} color={color ?? p.onSurface} weight={weight} />
    </Pressable>
  );
}

export { liquidGlass };

/**
 * The floating add button (D-056).
 *
 * It used to be a full-width pill carrying its label, which covered whatever
 * row or button happened to be under it — including, on the home screen, the
 * action of "your next step". A round icon button says the same thing in a
 * fifth of the area; the label stays as the screen-reader name and in the
 * long-press tooltip, and the touch target is still 56 points.
 */
const FAB_SIZE = 56;

/**
 * `hidden` (from `useFabOnScroll`) fades and slides the button away while the user
 * scrolls down, so it never covers the line being read (home plan, issue I1).
 * Hidden, it takes no touches and is hidden from screen readers. With Reduce
 * Motion it switches without animation.
 */
export function Fab({ label, onPress, testID, hidden = false }: { label: string; onPress: () => void; testID?: string; hidden?: boolean }) {
  const { p, rtl } = useUi();
  const reduced = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(hidden ? 0 : 1));
  useEffect(() => {
    const to = hidden ? 0 : 1;
    if (reduced) {
      shown.setValue(to);
      return;
    }
    const anim = Animated.timing(shown, { toValue: to, duration: Motion.base, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    anim.start();
    return () => anim.stop();
  }, [hidden, reduced, shown]);
  // Native resolves `end` inside the RTL root view (left in Arabic); react-native-web
  // maps `end` to the right even there, so the web preview takes the physical side.
  const side = Platform.OS === 'web' ? (rtl ? { left: Space.lg } : { right: Space.lg }) : { end: Space.lg };
  return (
    <Animated.View
      testID={testID ? `${testID}.wrap` : undefined}
      pointerEvents={hidden ? 'none' : 'box-none'}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={{
        position: 'absolute',
        bottom: Space.lg,
        ...side,
        opacity: shown,
        transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [FAB_SIZE / 2, 0] }) }, { scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
      }}
    >
      <PressScale testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
        <GlassFloatingActionButton size={FAB_SIZE}>
          <Icon name="add" size={IconSize.xl} color={p.onPrimary} />
        </GlassFloatingActionButton>
      </PressScale>
    </Animated.View>
  );
}

/** The glass button (named for the design system): a translucent pane with the brand-coloured label. */
export function GlassButton(props: Omit<Parameters<typeof Button>[0], 'kind'>) {
  return <Button {...props} kind="outlined" />;
}
