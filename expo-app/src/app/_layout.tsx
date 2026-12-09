import { useFonts } from 'expo-font';
import { type ErrorBoundaryProps, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Appearance, AppState as RNAppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { expoDbDriver } from '../data/expoDb';
import { AppController } from '../state/appController';
import { AppProvider, useAppState, useController, useUi } from '../ui/AppContext';
import { Button, EmptyState, Loading } from '../ui/components';
import { CrashScreen } from '../ui/crash';
import { setHapticsEnabled } from '../ui/feedback';
import { LockScreen } from '../ui/lock';
import { ToastHost } from '../ui/toast';
import { Fonts } from '../ui/theme';

/** A screen that fails to draw shows a calm page with "try again", not a closed app (D-078). */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <CrashScreen {...props} />;
}

export default function RootLayout() {
  const [controller] = useState(() => new AppController(expoDbDriver));
  const [fontsLoaded, fontError] = useFonts({
    [Fonts.light]: require('../../assets/fonts/IBMPlexSansArabic_300Light.ttf'),
    [Fonts.regular]: require('../../assets/fonts/IBMPlexSansArabic_400Regular.ttf'),
    [Fonts.medium]: require('../../assets/fonts/IBMPlexSansArabic_500Medium.ttf'),
    [Fonts.bold]: require('../../assets/fonts/IBMPlexSansArabic_700Bold.ttf'),
    // Only for the new currency signs (U+20C1, U+20C3); see assets/fonts/LICENSE-currency-fonts.txt.
    'CurrencySAR-Regular': require('../../assets/fonts/CurrencySAR-Regular.ttf'),
    'CurrencySAR-Bold': require('../../assets/fonts/CurrencySAR-Bold.ttf'),
    'CurrencyAED-Regular': require('../../assets/fonts/CurrencyAED-Regular.ttf'),
    'CurrencyOMR-Regular': require('../../assets/fonts/CurrencyOMR-Regular.ttf'),
  });

  useEffect(() => {
    controller.init();
    // Follow a month rollover when the app returns to the foreground.
    const sub = RNAppState.addEventListener('change', (s) => {
      if (s === 'active') controller.onResumed();
      else if (s === 'background') controller.onBackgrounded();
    });
    return () => {
      sub.remove();
      controller.dispose();
    };
  }, [controller]);

  return (
    <SafeAreaProvider>
      <AppProvider controller={controller}>
        {fontsLoaded || fontError ? <Root /> : null}
      </AppProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const st = useAppState();
  const c = useController();
  const { s, p, rtl } = useUi();
  // App lock: asked on a cold start and after > 60 s in the background —
  // never as a side effect of turning the setting on (that would remount
  // the navigator and drop the user's place).
  useEffect(() => setHapticsEnabled(st.haptics), [st.haptics]);
  // Native pieces (date picker, alerts, keyboard, switches) follow the APP's light/dark choice, not only the phone's.
  useEffect(() => {
    // D-124: the app's choice wins; «حسب النظام» hands it back to the phone.
    Appearance.setColorScheme?.(st.themeMode === 'system' ? 'unspecified' : st.themeMode);
  }, [st.themeMode]);
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const lockOn = useRef(st.appLock);
  useEffect(() => {
    lockOn.current = st.appLock;
  }, [st.appLock]);
  // Checked once, on the first ready render (state adjusted during render,
  // not in an effect: no extra pass that could flash the app before the lock).
  const [checkedAtStart, setCheckedAtStart] = useState(false);
  if (st.status === 'ready' && !checkedAtStart) {
    setCheckedAtStart(true);
    if (st.appLock) setNeedsUnlock(true);
  }
  const leftAt = useRef<number | null>(null);
  // Privacy cover (THARWATI_AUDIT F-02): with the app lock on, the app-switcher
  // snapshot must not show the user's money. iOS takes it on 'inactive', so
  // cover the screen as soon as the app stops being active.
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (state) => {
      setCovered(state !== 'active' && lockOn.current);
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active' && lockOn.current && leftAt.current != null && Date.now() - leftAt.current > 60_000) setNeedsUnlock(true);
    });
    return () => sub.remove();
  }, []);

  // D-104: no system bar anywhere — each page draws its own green band with
  // back (or close, on a sheet: iOS sheets have no back button), see StackHero.
  const modal = { presentation: 'modal' as const };
  // Explicit layout direction: correct RTL/LTR without relying on the device
  // language or a native restart (works the same in Expo Go and in an APK).
  const content =
    st.status === 'loading' ? (
      <Loading />
    ) : st.status === 'error' ? (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: p.background }}>
        <EmptyState icon="error" title={s.errLoad} action={<Button label={s.retry} onPress={() => c.init()} />} />
      </View>
    ) : st.appLock && (needsUnlock || !checkedAtStart) ? (
      <LockScreen onUnlock={() => setNeedsUnlock(false)} />
    ) : (
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: p.background },
        }}
      >
        <Stack.Protected guard={st.onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="summary" options={{ title: s.summaryTitle }} />
          <Stack.Screen name="analytics" options={{ title: s.navAnalytics }} />
          <Stack.Screen name="goals" options={{ title: s.navGoals }} />
          <Stack.Screen name="guide" options={{ title: s.guideTitle }} />
          <Stack.Screen name="income" options={{ title: s.incomeTitle }} />
          <Stack.Screen name="budgets" options={{ title: s.budgetsScreenTitle }} />
          <Stack.Screen name="categories" options={{ title: s.categories }} />
          <Stack.Screen name="profile" options={{ title: s.yourPlan, headerShown: false }} />
          <Stack.Screen name="expense/[id]" options={{ ...modal, title: s.addExpense }} />
          <Stack.Screen name="wealth" options={{ title: s.wealthOpen }} />
          <Stack.Screen name="principles" options={{ title: s.principlesTitle }} />
          <Stack.Screen name="persona" options={{ title: s.personaTitle }} />
          <Stack.Screen name="invest" options={{ title: s.investTitle }} />
          <Stack.Screen name="invest-calc" options={{ title: s.investCalcTitle }} />
          <Stack.Screen name="home-sections" options={{ title: s.homeCustomize }} />
          <Stack.Screen name="freedom" options={{ title: s.freedomTitle }} />
          <Stack.Screen name="review" options={{ title: s.reviewTitle }} />
          <Stack.Screen name="notifications" options={{ title: s.notifyTitle }} />
          <Stack.Screen name="country" options={{ title: s.countryTitle }} />
          <Stack.Screen name="holding/[id]" options={{ title: s.ledgerTitle }} />
          <Stack.Screen name="plan" options={{ title: s.planTitle }} />
          <Stack.Screen name="why" options={{ title: s.whyTitle }} />
          <Stack.Screen name="money" options={{ title: s.moneyTitle }} />
          <Stack.Screen name="ask" options={{ title: s.askTitle }} />
          <Stack.Screen name="plus" options={{ ...modal, title: s.plusTitle }} />
          <Stack.Screen name="debt/[id]" options={{ ...modal, title: s.addDebt }} />
          <Stack.Screen name="asset/[id]" options={{ ...modal, title: s.addAsset }} />
          <Stack.Screen name="quick-add" options={{ ...modal, title: s.quickAdd }} />
          <Stack.Screen name="bank-sms" options={{ ...modal, title: s.bankSmsTitle }} />
          <Stack.Screen name="goal/[id]" options={{ ...modal, title: s.addGoal }} />
        </Stack.Protected>
        <Stack.Protected guard={!st.onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    );

  return (
    <View style={{ flex: 1, direction: rtl ? 'rtl' : 'ltr', backgroundColor: p.background }}>
      {/* Light text over the green band every signed-in page now starts with (D-104). */}
      <StatusBar style={p.dark || (st.onboarded && st.status === 'ready' && !(st.appLock && needsUnlock)) ? 'light' : 'dark'} />
      {content}
      <ToastHost />
      {covered && <View testID="privacyCover" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: p.background }} />}
    </View>
  );
}
