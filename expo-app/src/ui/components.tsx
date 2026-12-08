import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { ActivityIndicator, Alert, Animated, Easing, NativeScrollEvent, NativeSyntheticEvent, Platform, Pressable, ScrollView, Switch, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { router, useRoute } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { addMonths } from '../core/dates';
import { toArabicDigits } from '../core/digits';
import { useAppState, useController, useUi } from './AppContext';
import { categoryIcon, CURRENCY_SIGN_FONTS, formatMonth, hijriMonthLabel } from './format';
import { PressScale, useCountUp, useReducedMotion } from './motion';
import { IconName, PhIcon } from './icons';
import type { Category } from '../domain/models';

import { GlassSheen, HeroSheen, useGlassCard } from './glass';
import type { Strings } from './i18n';
import { iconTone, Elevation, Fonts, glassOf, IconSize, MIN_TAP, Motion, Radii, Space, Type, type Palette, TypeVariant, withAlpha } from './theme';

export type { IconName } from './icons';

// -- text ---------------------------------------------------------------------

type Variant = TypeVariant;

/**
 * Text that follows the UI direction (right-aligned in Arabic) regardless of
 * the device language, so the layout is correct in Expo Go too.
 */
export function T({
  children,
  variant = 'body',
  color,
  muted,
  center,
  style,
  testID,
  numberOfLines,
  fit,
}: {
  children: ReactNode;
  variant?: Variant;
  color?: string;
  muted?: boolean;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  testID?: string;
  numberOfLines?: number;
  /** One line that shrinks to fit (native). The web cannot shrink text, so there it wraps instead of cutting a figure off. */
  fit?: boolean;
}) {
  const { p, rtl, arabicDigits, say } = useUi();
  // Screen readers don't know the new currency characters yet: speak their names.
  const spoken = typeof children === 'string' && SIGN_RE.test(children) ? say(children) : undefined;
  return (
    <Text
      testID={testID}
      accessibilityLabel={spoken}
      numberOfLines={fit && Platform.OS !== 'web' ? 1 : numberOfLines}
      adjustsFontSizeToFit={fit}
      minimumFontScale={fit ? 0.5 : undefined}
      maxFontSizeMultiplier={2}
      style={[
        Type[variant],
        {
          color: color ?? (muted ? p.onSurfaceMuted : p.onSurface),
          textAlign: center ? 'center' : rtl ? 'right' : 'left',
          writingDirection: rtl ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {withCurrencySigns(
        arabicDigits ? withArabicDigits(children) : children,
        variant === 'body' || variant === 'small' || variant === 'hero' ? 'regular' : 'bold',
        // D-102: next to light hero figures a full-size sign outweighs the number; it steps back to 70 %.
        variant === 'hero' ? { fontSize: Math.round((StyleSheet.flatten([Type.hero, style]).fontSize ?? Type.hero.fontSize) * HERO_SIGN_SCALE) } : undefined,
      )}
    </Text>
  );
}

/** Draw new currency signs (U+20C1 / U+20C3) with their bundled font; system fonts don't have them yet. */
const SIGN_RE = new RegExp(`([${Object.keys(CURRENCY_SIGN_FONTS).join('')}])`);
export const HERO_SIGN_SCALE = 0.7;
function withCurrencySigns(c: ReactNode, weight: 'regular' | 'bold', size?: TextStyle): ReactNode {
  if (typeof c === 'string') {
    if (!SIGN_RE.test(c)) return c;
    return c.split(SIGN_RE).map((part, i) =>
      CURRENCY_SIGN_FONTS[part] ? (
        <Text key={i} style={{ fontFamily: CURRENCY_SIGN_FONTS[part][weight], ...size }}>
          {part}
        </Text>
      ) : (
        part
      ),
    );
  }
  if (Array.isArray(c)) return c.map((x) => withCurrencySigns(x, weight, size));
  return c;
}

function withArabicDigits(c: ReactNode): ReactNode {
  if (typeof c === 'string') return toArabicDigits(c);
  if (typeof c === 'number') return toArabicDigits(String(c));
  if (Array.isArray(c)) return c.map(withArabicDigits);
  return c;
}

/** App icon (Phosphor duotone by default); mirrors directional icons in RTL. */
export function Icon({ name, size = IconSize.xl, color, weight }: { name: IconName; size?: number; color?: string; weight?: 'duotone' | 'regular' }) {
  const { p, rtl } = useUi();
  return <PhIcon name={name} size={size} color={color ?? p.onSurface} weight={weight} rtl={rtl} />;
}

// -- layout -------------------------------------------------------------------

/** Scrollable screen body with the standard gutter. */
/** Widest a single column of text and amounts should ever get. */
export const READABLE_WIDTH = 720;

/**
 * `onScroll` lets a floating button step aside while the user reads (see `useFabOnScroll`).
 * On a tablet or an unfolded phone the column stops at READABLE_WIDTH and
 * centres (D-078): Android 16 lets every app fill a large screen, and a line
 * of Arabic 1,200 points wide is not read, it is searched.
 */
export function Screen({ children, testID, onScroll, title }: { children: ReactNode; testID?: string; onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void; /** The page's title, when it differs from its default (edit vs add). */ title?: string }) {
  const { p, s } = useUi();
  const page = useStackPage();
  // D-108: on a page, the header stays put and the content glides under its frosted glass;
  // its hairline appears only once something is actually underneath.
  const [raised, setRaised] = useState(false);
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const up = e.nativeEvent.contentOffset.y > 2;
    if (up !== raised) setRaised(up);
    onScroll?.(e);
  };
  return (
    <ScrollView
      testID={testID}
      style={{ backgroundColor: p.background }}
      contentContainerStyle={{ padding: Space.gutter, paddingBottom: 120, gap: Space.lg, width: '100%', maxWidth: READABLE_WIDTH, alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
      stickyHeaderIndices={page ? [0] : undefined}
      onScroll={page || onScroll ? handleScroll : undefined}
      scrollEventThrottle={page || onScroll ? 16 : undefined}
    >
      {page && <StackHero title={title ?? page.title(s)} modal={page.modal} raised={raised} />}
      {children}
    </ScrollView>
  );
}

/**
 * D-105: the green band belongs to the five tabs only — the doors into the app.
 * A page pushed over them, or a sheet, gets one calm header on the canvas:
 * the same back (or close) and title in the same place on every page, and no
 * second wall of green (D-104 put the band everywhere; it drowned the content).
 */
type StackPage = { title: (s: Strings) => string; modal?: boolean };
export const STACK_PAGES: Record<string, StackPage> = {
  income: { title: (s) => s.incomeTitle },
  budgets: { title: (s) => s.budgetsScreenTitle },
  categories: { title: (s) => s.categories },
  wealth: { title: (s) => s.wealthOpen },
  principles: { title: (s) => s.principlesTitle },
  persona: { title: (s) => s.personaTitle },
  invest: { title: (s) => s.investTitle },
  freedom: { title: (s) => s.freedomTitle },
  review: { title: (s) => s.reviewTitle },
  notifications: { title: (s) => s.notifyTitle },
  country: { title: (s) => s.countryTitle },
  'holding/[id]': { title: (s) => s.ledgerTitle },
  plan: { title: (s) => s.planTitle },
  why: { title: (s) => s.whyTitle },
  money: { title: (s) => s.moneyTitle },
  ask: { title: (s) => s.askTitle },
  'expense/[id]': { title: (s) => s.addExpense, modal: true },
  plus: { title: (s) => s.plusTitle, modal: true },
  'debt/[id]': { title: (s) => s.addDebt, modal: true },
  'asset/[id]': { title: (s) => s.addAsset, modal: true },
  'quick-add': { title: (s) => s.quickAdd, modal: true },
  'bank-sms': { title: (s) => s.bankSmsTitle, modal: true },
  'goal/[id]': { title: (s) => s.addGoal, modal: true },
};

/** The stack page this screen is, or null on a tab, onboarding or outside a navigator. */
export function useStackPage(): StackPage | null {
  let name: string | undefined;
  try {
    // Always called, once per render; the try only catches "not inside a navigator".
    // eslint-disable-next-line react-hooks/rules-of-hooks
    name = useRoute().name;
  } catch {
    name = undefined;
  }
  return name != null && Object.prototype.hasOwnProperty.call(STACK_PAGES, name) ? STACK_PAGES[name] : null;
}

/**
 * The header of a stack page: back (or close, on a sheet) and the title, on
 * frosted glass that stays put while the page scrolls under it (D-108). Real
 * Liquid Glass where the system has it, the system blur on older iOS, and a
 * near-opaque frost on Android and the web — never a see-through fake.
 */
export function StackHero({ title, modal = false, raised = false }: { title: string; modal?: boolean; raised?: boolean }) {
  const { p, s } = useUi();
  const insets = useSafeAreaInsets();
  // A sheet on iOS starts below the status bar; a pushed page starts under it.
  const top = modal && Platform.OS === 'ios' ? Space.sm : insets.top + Space.md;
  const frame: ViewStyle = {
    marginHorizontal: -Space.gutter,
    marginTop: -Space.gutter,
    paddingHorizontal: Space.sm,
    paddingTop: top,
    paddingBottom: Space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: raised ? p.outline : 'transparent',
  };
  const body = (
    <>
      {/* Dark clock and battery on the light canvas; the tab underneath gets its light ones back on return. */}
      <StatusBar style="dark" />
      <Row gap={Space.xs} style={{ minHeight: MIN_TAP }}>
        <IconButton
          icon={modal ? 'close' : 'back'}
          label={modal ? s.cancel : s.back}
          // A clean line chevron, as on every platform's own back button; duotone reads as a "play" triangle.
          weight="regular"
          testID={modal ? 'modal.cancel' : 'header.back'}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <View style={{ flex: 1, minWidth: 0 }} accessibilityRole="header">
          <T variant="headline" numberOfLines={2}>
            {title}
          </T>
        </View>
      </Row>
    </>
  );
  if (liquidGlass()) {
    return (
      <GlassView glassEffectStyle="regular" style={frame}>
        {body}
      </GlassView>
    );
  }
  // Older iOS: the system's own chrome material (a real blur), veiled with the canvas so the
  // header keeps the app's tone. Android blurs only what it is explicitly pointed at (a
  // BlurTargetView), which a header inside the scroll it covers cannot be, and the web build
  // does not blur reliably: both get the clean near-opaque frost — Material's own pinned bar.
  if (Platform.OS === 'ios') {
    return (
      <BlurView intensity={80} tint="systemChromeMaterialLight" style={[frame, { backgroundColor: withAlpha(p.background, 0.6) }]}>
        {body}
      </BlurView>
    );
  }
  return <View style={[frame, { backgroundColor: withAlpha(p.background, 0.985) }]}>{body}</View>;
}

/**
 * How far the first card reaches up into the band (D-093). The band ends in a
 * clean curved edge instead of a long fade: a fade from green into a light grey
 * canvas passes through a muddy grey-green, which is what made the screens look cheap.
 */
export const FADE = 72;
const CURVE = 28;

/** The deep-green wallpaper behind the header: brand green lit from the top, ending in a curved edge. */
export function Wallpaper() {
  const { p } = useUi();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // The solid base is the gradient's middle stop: the band is green from the first frame,
      // before the gradient has measured itself (no white flash behind a white title, D-104).
      style={[StyleSheet.absoluteFill, { backgroundColor: p.dark ? '#093F31' : p.hero, borderBottomLeftRadius: CURVE, borderBottomRightRadius: CURVE, overflow: 'hidden' }]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w !== size.w || h !== size.h) setSize({ w, h });
      }}
    >
      {size.w > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={`base${id}`} x1="0" y1="0" x2="0" y2={size.h} gradientUnits="userSpaceOnUse">
              {/* D-086: one clean vertical light on the brand green — no coloured glows. */}
              {/* D-087: deep emerald, lit from the top — the depth of a premium card, not a flat fill. */}
              <Stop offset="0" stopColor={p.dark ? '#0F4B3B' : '#17694F'} />
              <Stop offset="0.55" stopColor={p.dark ? '#093F31' : '#0F513F'} />
              <Stop offset="1" stopColor={p.dark ? '#062A20' : '#0B4334'} />
            </LinearGradient>
          </Defs>
          <Rect width={size.w} height={size.h} fill={`url(#base${id})`} />
        </Svg>
      )}
    </View>
  );
}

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
}) {
  const { p } = useUi();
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
  const border = disabled && (kind === 'outlined' || kind === 'danger') ? p.outline : kind === 'outlined' ? p.primary : kind === 'danger' ? p.negative : 'transparent';
  const labelStyle = { fontFamily: Fonts.medium };
  const small = size === 'sm';
  // A button with no background needs no barrel of padding around its label.
  const flat = kind === 'text' || kind === 'danger';
  const height = small ? 40 : MIN_TAP;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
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
      onPress={onPress}
      hitSlop={compact ? { top: (MIN_TAP - h) / 2, bottom: (MIN_TAP - h) / 2, left: (MIN_TAP - w) / 2, right: (MIN_TAP - w) / 2 } : 4}
      style={({ pressed }) => ({ width: w, height: h, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}
    >
      <Icon name={icon} size={compact ? IconSize.lg : undefined} color={color ?? p.onSurface} weight={weight} />
    </Pressable>
  );
}

/** True only on an iOS version that can actually draw the material (D-057). */
export function liquidGlass(): boolean {
  try {
    return Platform.OS === 'ios' && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

/**
 * Floating action button pinned to the bottom "end" corner. On iOS 26+ it is
 * an emerald-tinted Liquid Glass control — Apple's guidance: glass for
 * controls floating above content, never for the content itself. Elsewhere a
 * solid emerald button.
 */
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
  const round = { width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_SIZE / 2, alignItems: 'center', justifyContent: 'center' } as const;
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
        {liquidGlass() ? (
          <GlassView glassEffectStyle="regular" tintColor={p.primary} isInteractive style={round}>
            <Icon name="add" size={IconSize.xl} color={p.onPrimary} />
          </GlassView>
        ) : (
          <View style={{ ...round, backgroundColor: p.primary, ...Elevation.overlay }}>
            <Icon name="add" size={IconSize.xl} color={p.onPrimary} />
          </View>
        )}
      </PressScale>
    </Animated.View>
  );
}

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

export function Field({ label, error, hint, suffix, ltr, ...props }: TextInputProps & { label: string; error?: string | null; hint?: string; suffix?: string; ltr?: boolean }) {
  const { p, rtl } = useUi();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: Space.xs }}>
      <T variant="label" color={p.onSurfaceMuted}>
        {label}
      </T>
      <Row
        style={{
          borderWidth: error || focused ? 2 : 1,
          borderColor: error ? p.negative : focused ? p.primary : p.borderStrong,
          borderRadius: Radii.md,
          backgroundColor: p.surface,
          paddingHorizontal: Space.md,
          minHeight: MIN_TAP,
        }}
      >
        <TextInput
          keyboardAppearance={p.dark ? 'dark' : 'light'}
          selectionColor={p.primary}
          accessibilityLabel={label}
          placeholder={hint}
          placeholderTextColor={p.textSubtle}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          maxFontSizeMultiplier={2}
          style={{
            flex: 1,
            // Lets the input shrink so a suffix (currency) stays inside the box.
            minWidth: 0,
            color: p.onSurface,
            fontFamily: Fonts.regular,
            fontSize: 16,
            paddingVertical: Space.sm,
            textAlign: rtl ? 'right' : 'left',
            // Numbers are typed left-to-right even in Arabic.
            writingDirection: ltr ? 'ltr' : rtl ? 'rtl' : 'ltr',
            ...(ltr ? { fontVariant: ['tabular-nums'] as const } : null),
            // Craft audit: the box already draws its own focus ring (the brand border), so the browser's
            // second, black outline inside it is dropped on the web. Focus stays visible.
            ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
          }}
          {...props}
        />
        {suffix ? (
          <T variant="label" color={p.textSubtle}>
            {suffix}
          </T>
        ) : null}
      </Row>
      {error ? (
        <T variant="small" color={p.negative} testID={props.testID ? `${props.testID}.error` : undefined}>
          {error}
        </T>
      ) : null}
    </View>
  );
}

// -- feedback & status --------------------------------------------------------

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
export function MonthSwitcher({ compact = false }: { compact?: boolean } = {}) {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const isCurrent = st.month.year === st.today.year && st.month.month === st.today.month;
  const hijri = hijriMonthLabel(st.month, st.locale);
  if (compact) {
    // A pill for a screen header: the month and its arrows, nothing else (the Hijri month goes under the title).
    return (
      // H2: the pill hugs its content (compact arrows), so the title side keeps room for the Hijri line.
      <Row gap={0} style={{ flexShrink: 0, backgroundColor: p.surface, borderRadius: Radii.pill, borderWidth: StyleSheet.hairlineWidth, borderColor: p.outline, paddingHorizontal: Space.xxs }}>
        <IconButton compact testID="month.prev" icon="back" label={s.prevMonth} onPress={() => runGuarded(() => c.setMonth(addMonths(st.month, -1)), s.errLoad)} />
        <T variant="label" testID="month.label">
          {formatMonth(st.month, st.locale)}
        </T>
        <IconButton compact testID="month.next" icon="forward" label={s.nextMonth} disabled={isCurrent} onPress={() => runGuarded(() => c.setMonth(addMonths(st.month, 1)), s.errLoad)} />
      </Row>
    );
  }
  return (
    <Row style={{ justifyContent: 'center' }}>
      <IconButton testID="month.prev" icon="back" label={s.prevMonth} onPress={() => runGuarded(() => c.setMonth(addMonths(st.month, -1)), s.errLoad)} />
      <View style={{ flexShrink: 1 }}>
        <T variant="subtitle" center testID="month.label">
          {formatMonth(st.month, st.locale)}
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

/** Brand switch: emerald when on, clear track when off, white thumb on Android (iOS draws its own). */
export function Toggle({ value, onValueChange, testID, accessibilityLabel, disabled = false }: { value: boolean; onValueChange: (v: boolean) => void; testID?: string; accessibilityLabel?: string; disabled?: boolean }) {
  const { p } = useUi();
  return (
    <Switch
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      value={value}
      onValueChange={onValueChange}
      trackColor={{ true: p.primary, false: p.borderStrong }}
      ios_backgroundColor={p.borderStrong}
      thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'}
      // D-094: react-native-web paints the 'on' knob teal unless told otherwise.
      {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null)}
    />
  );
}

// -- shared panels ----------------------------------------------------------------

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

/** Shown by current-month tools (principles, investing) while a past month is being viewed. */
export function CurrentMonthOnly() {
  const st = useAppState();
  const c = useController();
  const { s } = useUi();
  return (
    <Card testID="currentMonthOnly">
      <T>{s.currentMonthOnly(formatMonth(st.month, st.locale))}</T>
      <Button label={s.goToCurrentMonth} onPress={() => runGuarded(() => c.setMonth({ year: st.today.year, month: st.today.month }), s.errLoad)} testID="currentMonthOnly.go" />
    </Card>
  );
}
