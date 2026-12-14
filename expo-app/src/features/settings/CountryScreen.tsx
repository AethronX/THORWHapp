import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { COUNTRIES, countryForCurrency } from '../../core/countries';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Icon, runGuarded, Screen, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { countryName } from '../../ui/format';
import { useGlassLook } from '../../ui/glass';
import { IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

/**
 * Choosing a country (D-076): its own screen, as in iOS Settings and Google's
 * apps, instead of 22 radio rows inline in Settings. One grouped list; the
 * check mark sits on the selected row; picking one goes back.
 */
export default function Country() {
  const st = useAppState();
  const c = useController();
  const { s, p, rtl } = useUi();
  const pane = useGlassLook('card');
  const current = st.country ?? countryForCurrency(st.currency.code)?.code;

  async function pick(code: string) {
    const ok = await runGuarded(() => c.setCountry(code), s.errGeneric);
    if (!ok) return;
    haptic.tick();
    if (router.canGoBack()) router.back();
  }

  return (
    <Screen testID="country">
      <View accessibilityRole="radiogroup" style={{ borderRadius: Radii.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: pane.borderColor, backgroundColor: pane.backgroundColor, overflow: 'hidden' }}>
        {COUNTRIES.map((x, i) => {
          const selected = current === x.code;
          const weekend = x.weekend[0] === 5 ? s.weekendFriSat : s.weekendSatSun;
          return (
            <Pressable
              key={x.code}
              testID={`settings.country.${x.code}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${countryName(x.code, st.locale)}${s.listSep}${weekend}`}
              onPress={() => pick(x.code)}
              style={({ pressed }) => ({
                minHeight: MIN_TAP,
                flexDirection: 'row',
                alignItems: 'center',
                gap: Space.md,
                paddingHorizontal: Space.lg,
                paddingVertical: Space.sm,
                backgroundColor: pressed ? p.surfaceMuted : 'transparent',
              })}
            >
              {i > 0 && <View style={{ position: 'absolute', top: 0, height: StyleSheet.hairlineWidth, backgroundColor: p.outline, ...(rtl ? { right: Space.lg, left: 0 } : { left: Space.lg, right: 0 }) }} />}
              <View style={{ flex: 1 }}>
                <T color={selected ? p.primary : p.onSurface}>{countryName(x.code, st.locale)}</T>
                <T variant="small" muted>
                  {weekend}
                </T>
              </View>
              {selected && <Icon name="check" size={IconSize.lg} color={p.primary} weight="regular" />}
            </Pressable>
          );
        })}
      </View>
      <T variant="small" muted>
        {s.countryNote}
      </T>
    </Screen>
  );
}
