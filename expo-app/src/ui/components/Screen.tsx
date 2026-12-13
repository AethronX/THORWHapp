/** The screen scaffold: scroll body, stack-page header and the header wallpaper. */
import { TONE } from '../brandTone';
import { ComponentProps, ReactNode, useContext, useId, useState } from 'react';
import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import { KeyboardAvoidingView, NativeScrollEvent, NativeSyntheticEvent, Platform, ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { router, useRoute } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useUi } from '../AppContext';
import type { Strings } from '../i18n';
import type { GuideTopic } from '../guideTopics';
import { MIN_TAP, Nav, Space, withAlpha, Fixed } from '../theme';
import { T } from './Text';
import { Row } from './Layout';
import { IconButton, liquidGlass } from './Buttons';
import { Aurora } from '../glass';

/** Widest a single column of text and amounts should ever get. */
export const READABLE_WIDTH = 720;

/**
 * `onScroll` lets a floating button step aside while the user reads (see `useFabOnScroll`).
 * On a tablet or an unfolded phone the column stops at READABLE_WIDTH and
 * centres (D-078): Android 16 lets every app fill a large screen, and a line
 * of Arabic 1,200 points wide is not read, it is searched.
 */
export function Screen({ children, testID, onScroll, title, scrollRef }: { children: ReactNode; testID?: string; onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void; /** The page's title, when it differs from its default (edit vs add). */ title?: string; /** Lets a long page jump to one of its sections. */ scrollRef?: ComponentProps<typeof ScrollView>['ref'] }) {
  const { p, s } = useUi();
  const page = useStackPage();
  const insets = useContext(SafeAreaInsetsContext) ?? { bottom: 0 }; // no provider in some tests
  // D-108: on a page, the header stays put and the content glides under its frosted glass;
  // its hairline appears only once something is actually underneath.
  const [raised, setRaised] = useState(false);
  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const up = e.nativeEvent.contentOffset.y > 2;
    if (up !== raised) setRaised(up);
    onScroll?.(e);
  };
  return (
    <KeyboardAware>
    {/* D-221: the aurora stays put behind the glass while the page scrolls. */}
    <View testID={testID ? `${testID}.canvas` : undefined} style={{ flex: 1, backgroundColor: p.background }}>
    <Aurora />
    <ScrollView
      ref={scrollRef}
      testID={testID}
      style={{ backgroundColor: 'transparent' }}
      contentContainerStyle={{ padding: Space.gutter, paddingBottom: Nav.clearance(insets.bottom), gap: Space.lg, width: '100%', maxWidth: READABLE_WIDTH, alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
      stickyHeaderIndices={page ? [0] : undefined}
      onScroll={page || onScroll ? handleScroll : undefined}
      scrollEventThrottle={page || onScroll ? 16 : undefined}
    >
      {page && <StackHero title={title ?? page.title(s)} modal={page.modal} raised={raised} guide={page.guide} />}
      {children}
    </ScrollView>
    </View>
    </KeyboardAware>
  );
}

/**
 * D-105: the green band belongs to the five tabs only — the doors into the app.
 * A page pushed over them, or a sheet, gets one calm header on the canvas:
 * the same back (or close) and title in the same place on every page, and no
 * second wall of green (D-104 put the band everywhere; it drowned the content).
 */
/** `guide`: the «طريقة الاستخدام» topic that explains this page; the header then carries a «?». */
type StackPage = { title: (s: Strings) => string; modal?: boolean; guide?: GuideTopic };
export const STACK_PAGES: Record<string, StackPage> = {
  guide: { title: (s) => s.guideTitle },
  income: { title: (s) => s.incomeTitle },
  recurring: { title: (s) => s.fixedTitle },
  settings: { title: (s) => s.navSettings },
  categories: { title: (s) => s.categories },
  invest: { title: (s) => s.investTitle, guide: 'invest' },
  'invest-calc': { title: (s) => s.investCalcTitle, guide: 'invest' },
  review: { title: (s) => s.reviewTitle },
  notifications: { title: (s) => s.notifyTitle },
  challenge: { title: (s) => s.challengeTitle },
  country: { title: (s) => s.countryTitle },
  'holding/[id]': { title: (s) => s.ledgerTitle },
  plan: { title: (s) => s.planTitle, guide: 'plan' },
  why: { title: (s) => s.whyTitle, guide: 'why' },
  trend: { title: (s) => s.trendPage },
  money: { title: (s) => s.moneyTitle, guide: 'money' },
  ask: { title: (s) => s.askTitle, guide: 'ask' },
  auto: { title: (s) => s.autoTitle },
  commitments: { title: (s) => s.commitTitle },
  'expense/[id]': { title: (s) => s.addExpense, modal: true },
  plus: { title: (s) => s.plusTitle, modal: true },
  'debt/[id]': { title: (s) => s.addDebt, modal: true },
  'asset/[id]': { title: (s) => s.addAsset, modal: true },
  'quick-add': { title: (s) => s.quickAdd, modal: true },
  'goal/[id]': { title: (s) => s.addGoal, modal: true },
  'transfer/[id]': { title: (s) => s.accEditTransfer, modal: true },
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
export function StackHero({ title, modal = false, raised = false, guide }: { title: string; modal?: boolean; raised?: boolean; guide?: GuideTopic }) {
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
      {/* Clock and battery contrast with the canvas; the tab underneath gets its own back on return. */}
      <StatusBar style={p.dark ? 'light' : 'dark'} />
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
        {guide && (
          <IconButton
            icon="guide"
            label={s.guideTitle}
            weight="regular"
            testID="header.guide"
            onPress={() => router.push({ pathname: '/guide', params: { topic: guide } })}
          />
        )}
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
      style={[StyleSheet.absoluteFill, { backgroundColor: p.dark ? Fixed.heroDeep : p.hero, borderBottomLeftRadius: CURVE, borderBottomRightRadius: CURVE, overflow: 'hidden' }]}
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
              <Stop offset="0" stopColor={p.dark ? Fixed.heroDeepTop : TONE.top} />
              <Stop offset="0.55" stopColor={p.dark ? Fixed.heroDeep : TONE.main} />
              <Stop offset="1" stopColor={p.dark ? Fixed.heroDeepBottom : TONE.bottom} />
            </LinearGradient>
          </Defs>
          <Rect width={size.w} height={size.h} fill={`url(#base${id})`} />
        </Svg>
      )}
    </View>
  );
}

/**
 * D-164: keeps what the user is typing in view. Android 15+ draws edge to edge,
 * where the system no longer resizes the window for the keyboard, so a field in
 * the lower half sat behind it. This shrinks its content by the keyboard's
 * height on both platforms, and the page scrolls the focused field into view.
 */
export function KeyboardAware({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}
