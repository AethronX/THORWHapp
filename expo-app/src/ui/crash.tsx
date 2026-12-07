import { Pressable, Text, useColorScheme, View } from 'react-native';

import { dark, light, MIN_TAP, Radii, Space, Type } from './theme';

/**
 * What the user sees if a screen fails to draw (D-078), instead of the app
 * closing on them. Apple's and Google's quality bars both count a crash
 * against the app (Android vitals: 1.09 % of users a day is the bad-behaviour
 * line); a calm page with one way forward keeps the user in the app.
 *
 * It sits outside every provider (expo-router puts the root ErrorBoundary
 * around the root layout), so it reads nothing from the app: the phone's
 * light or dark mode, both languages, and only the error's existence. The
 * error's text is never shown outside development: it can carry internals.
 * The data is not touched: it lives in SQLite on the device either way.
 */
export function CrashScreen({ error, retry }: { error: Error; retry: () => unknown }) {
  const p = useColorScheme() === 'dark' ? dark : light;
  return (
    <View testID="crash" accessibilityRole="alert" style={{ flex: 1, backgroundColor: p.background, justifyContent: 'center', padding: Space.xl, gap: Space.lg }}>
      <View style={{ gap: Space.xs }}>
        <Text style={[Type.title, { color: p.onSurface, textAlign: 'center' }]}>حدث خطأ غير متوقّع</Text>
        <Text style={[Type.body, { color: p.textSubtle, textAlign: 'center' }]}>بياناتك باقية على جهازك. حاول مرة أخرى.</Text>
      </View>
      <View style={{ gap: Space.xs }}>
        <Text style={[Type.title, { color: p.onSurface, textAlign: 'center' }]}>Something went wrong</Text>
        <Text style={[Type.body, { color: p.textSubtle, textAlign: 'center' }]}>Your data stays on this device. Please try again.</Text>
      </View>
      {__DEV__ && (
        <Text testID="crash.detail" selectable style={[Type.small, { color: p.textSubtle, textAlign: 'center' }]}>
          {error.message}
        </Text>
      )}
      <Pressable
        testID="crash.retry"
        accessibilityRole="button"
        accessibilityLabel="حاول مرة أخرى، Try again"
        onPress={() => retry()}
        style={({ pressed }) => ({
          alignSelf: 'center',
          minHeight: MIN_TAP,
          minWidth: 200,
          paddingHorizontal: Space.xl,
          borderRadius: Radii.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: p.primary,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text style={[Type.subtitle, { color: p.onPrimary }]}>حاول مرة أخرى · Try again</Text>
      </Pressable>
    </View>
  );
}
