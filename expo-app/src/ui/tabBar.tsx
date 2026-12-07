import { type ReactNode, useEffect, useState } from 'react';
import { GlassView } from 'expo-glass-effect';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Keyboard, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useUi } from './AppContext';
import { liquidGlass } from './components';
import { PressScale } from './motion';
import { Elevation, Fonts, IconSize, Space } from './theme';

/**
 * The floating tab bar (D-079), after the owner's reference: a capsule that
 * holds the tabs, a soft capsule behind the tab you are on, and the add button
 * as its own circle beside it — the primary action next to the navigation
 * instead of floating over the content.
 *
 * - The add button does what the open tab is about: a goal on Goals, an
 *   expense everywhere else. Its testID follows the tab, so the IDs the old
 *   floating buttons had (`dashboard.addExpense`, `expenses.add`,
 *   `goals.add`) still find it.
 * - It floats: screens keep 120 pt of bottom padding, so the last line of a
 *   page always scrolls clear of it.
 * - On iOS 26 both shapes are Liquid Glass; elsewhere a solid surface with a
 *   hairline and a soft shadow.
 * - On Android it steps aside while the keyboard is open (the window resizes,
 *   so it would otherwise ride on top of the keyboard).
 */

/** Height of the capsule and diameter of the add circle. */
export const TAB_BAR_HEIGHT = 64;
/** The widest the bar grows on a tablet or an unfolded phone. */
const MAX_WIDTH = 560;
/** Space between the capsule's edge and the highlight of the open tab. */
const INSET = 4;

export type TabBarAdd = { label: string; testID: string; onPress: () => void };

function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** The capsule and the circle: Liquid Glass where the system draws it, a solid surface elsewhere. */
function Shape({ glass, style, children }: { glass: boolean; style: ViewStyle[]; children: ReactNode }) {
  return glass ? (
    <GlassView glassEffectStyle="regular" isInteractive style={style}>
      {children}
    </GlassView>
  ) : (
    <View style={style}>{children}</View>
  );
}

export function FloatingTabBar({ state, descriptors, navigation, insets, add }: BottomTabBarProps & { add: TabBarAdd }) {
  const { p } = useUi();
  const keyboard = useKeyboardOpen();
  if (keyboard) return null;

  const glass = liquidGlass();
  const shell: ViewStyle = glass
    ? { borderRadius: TAB_BAR_HEIGHT / 2, overflow: 'hidden' }
    : {
        borderRadius: TAB_BAR_HEIGHT / 2,
        backgroundColor: p.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: p.outline,
        ...Elevation.overlay,
        shadowOpacity: p.dark ? 0.4 : 0.1,
      };
  const highlight = glass ? (p.dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,81,63,0.08)') : p.dark ? p.surfaceTonal : p.surfaceMuted;

  return (
    <View
      testID="tabBar"
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom - Space.sm, Space.md), paddingHorizontal: Space.lg, alignItems: 'center' }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Space.sm + 2, width: '100%', maxWidth: MAX_WIDTH }}>
        <Shape glass={glass} style={[shell, { flex: 1, height: TAB_BAR_HEIGHT }]}>
          <View accessibilityRole="tablist" style={{ flex: 1, flexDirection: 'row', padding: INSET }}>
            {state.routes.map((route, i) => {
              const { options } = descriptors[route.key];
              const focused = state.index === i;
              const title = typeof options.title === 'string' ? options.title : route.name;
              const color = focused ? p.primary : p.onSurface;
              const onPress = () => {
                const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) navigation.navigate(route.name, route.params);
              };
              return (
                <PressScale
                  key={route.key}
                  testID={`tab.${route.name}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? title}
                  onPress={onPress}
                  onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
                  scaleTo={0.94}
                  outerStyle={{ flex: 1, minHeight: TAB_BAR_HEIGHT - 2 * INSET }}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1,
                    borderRadius: (TAB_BAR_HEIGHT - 2 * INSET) / 2,
                    backgroundColor: focused ? highlight : 'transparent',
                  }}
                >
                  {options.tabBarIcon?.({ focused, color, size: IconSize.xl })}
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    style={{ fontFamily: Fonts.medium, fontSize: 11, lineHeight: 16, color, paddingHorizontal: 2 }}
                  >
                    {title}
                  </Text>
                </PressScale>
              );
            })}
          </View>
        </Shape>
        <PressScale testID={add.testID} accessibilityRole="button" accessibilityLabel={add.label} onPress={add.onPress} scaleTo={0.92} outerStyle={{ width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT }}>
          <Shape glass={glass} style={[shell, { width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center' }]}>
            <Svg width={IconSize.xl + 4} height={IconSize.xl + 4} viewBox="0 0 28 28" accessibilityElementsHidden importantForAccessibility="no">
              <Path d="M14 4v20M4 14h20" stroke={p.onSurface} strokeWidth={2} strokeLinecap="round" />
            </Svg>
          </Shape>
        </PressScale>
      </View>
    </View>
  );
}
