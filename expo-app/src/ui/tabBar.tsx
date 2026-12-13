import { Fragment, type ReactNode, useEffect, useState } from "react";
import { GlassView } from "expo-glass-effect";
import { BlurView } from "expo-blur";
import { useReduceTransparency } from "./glass";
import { liquidGlass } from "./components/Buttons";
import type { BottomTabBarProps } from "expo-router/tabs";
import {
  Animated,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import Svg, { Path } from "react-native-svg";

import { router } from "expo-router";

import {
  isViewingCurrentMonth,
  recentSpending,
  weeklyReviewDue,
} from "../state/selectors";
import { useAppState, useUi } from "./AppContext";
import { haptic } from "./feedback";
import { Icon } from "./components";
import type { IconName } from "./icons";
import { PressScale, useReducedMotion } from "./motion";
import { TONE } from "./brandTone";
import { useTourTarget } from "./tour";
import {
  Type,
  Elevation,
  Fonts,
  IconSize,
  Nav,
  Radii,
  Space,
  withAlpha,
  glassTokens,
  Fixed,
} from "./theme";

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
export const TAB_BAR_HEIGHT = Nav.height;
/** The widest the bar grows on a tablet or an unfolded phone. */
const MAX_WIDTH = 560;
/** Space between the capsule's edge and the highlight of the open tab. */
const INSET = 4;
/** D-223: the add circle inside the capsule. */
const ADD_SIZE = TAB_BAR_HEIGHT - 2 * INSET;

export type TabBarAddItem = {
  key: string;
  icon: IconName;
  label: string;
  onPress: () => void;
};
export type TabBarAdd = {
  label: string;
  testID: string;
  onPress: () => void;
  /** D-090: everything you can add, on a long press. */ menu?: TabBarAddItem[];
  /** D-186: the menu item this tab is about; it becomes the top card and the long-press shortcut. */
  focusKey?: string;
};

function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** The capsule and the circle: Liquid Glass where the system draws it, a solid surface elsewhere. */
function Shape({
  glass,
  style,
  children,
}: {
  glass: boolean;
  style: ViewStyle[];
  children: ReactNode;
}) {
  const { p } = useUi();
  if (!glass) return <View style={style}>{children}</View>;
  // D-221: the system's Liquid Glass where it exists; elsewhere a real blur under a tinted pane with a bright rim.
  if (liquidGlass())
    return (
      <GlassView glassEffectStyle="regular" isInteractive style={style}>
        {children}
      </GlassView>
    );
  const g = glassTokens(p.dark);
  return (
    <View style={[...style, { overflow: "hidden", borderWidth: 1, borderColor: withAlpha(g.edge, p.dark ? 0.14 : 0.9), borderTopColor: withAlpha(g.rim, p.dark ? 0.3 : 1) }]}>
      <BlurView intensity={p.dark ? 50 : 60} tint={p.dark ? "dark" : "light"} experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(g.bar, g.barAlpha) }]} />
      {children}
    </View>
  );
}

/** The pages that have a button in the bar, in order (D-185). Every other tab is a real page reached from «المزيد» and from links. */
export const BAR_TABS: readonly string[] = [
  "index",
  "expenses",
  "budgets",
  "analytics",
];
/** D-223: the add circle goes right before this tab, so it sits in the middle of the four. */
const ADD_BEFORE = "budgets";

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  add,
}: BottomTabBarProps & { add: TabBarAdd }) {
  const { p, s } = useUi();
  const keyboard = useKeyboardOpen();
  const solidBars = useReduceTransparency();
  const [menuOpen, setMenuOpen] = useState(false);
  const tabsRef = useTourTarget("tabs");
  const addRef = useTourTarget("add");
  if (keyboard) return null;
  const bottom = Nav.offset(insets.bottom);

  // D-221: the bar is glass (solid again when the phone asks to reduce transparency).
  const glass = !solidBars;
  const shell: ViewStyle = glass
    ? { borderRadius: TAB_BAR_HEIGHT / 2, overflow: "hidden", ...Elevation.overlay, shadowOpacity: p.dark ? 0.45 : 0.12 }
    : {
        borderRadius: TAB_BAR_HEIGHT / 2,
        backgroundColor: p.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: p.outline,
        ...Elevation.overlay,
        shadowOpacity: p.dark ? 0.4 : 0.1,
      };
  const highlight = glass
    ? p.dark
      ? withAlpha(Fixed.white, 0.14)
      : `rgba(${TONE.rgb},0.08)`
    : p.dark
      ? p.surfaceTonal
      : p.surfaceMuted;

  // D-223 (master brief): + sits in the middle of the bar — Home, Activity, [+], Budgets, Insights.
  const addButton = (
        <View ref={addRef} collapsable={false} style={{ marginHorizontal: Space.xs, alignSelf: "center" }}>
          <PressScale
            testID={add.testID}
            accessibilityRole="button"
            accessibilityLabel={add.menu ? s.addMenu : add.label}
            accessibilityHint={add.menu ? s.addMenuHold(add.label) : undefined}
            accessibilityActions={
              add.menu ? [{ name: "longpress", label: add.label }] : undefined
            }
            onAccessibilityAction={(e) =>
              e.nativeEvent.actionName === "longpress" && add.onPress()
            }
            /* A tap opens every way to add (D-091); a long press is the shortcut to the tab's own add. */
            onPress={add.menu ? () => setMenuOpen(true) : add.onPress}
            onLongPress={add.menu ? add.onPress : undefined}
            scaleTo={0.92}
            outerStyle={{ width: ADD_SIZE, height: ADD_SIZE }}
          >
            <Shape
              glass={false}
              style={[
                shell,
                {
                  width: ADD_SIZE,
                  height: ADD_SIZE,
                  borderRadius: ADD_SIZE / 2,
                  alignItems: "center",
                  justifyContent: "center",
                  // D-218: the one filled circle on the bar — adding is the main action.
                  backgroundColor: p.primary,
                  borderColor: p.primary,
                },
              ]}
            >
              <Cross color={p.onPrimary} open={false} />
            </Shape>
          </PressScale>
        </View>
  );

  return (
    <View
      testID="tabBar"
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom,
        paddingHorizontal: Space.lg,
        alignItems: "center",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: Space.sm + 2,
          width: "100%",
          maxWidth: MAX_WIDTH,
        }}
      >
        <Shape
          glass={glass}
          style={[shell, { flex: 1, height: TAB_BAR_HEIGHT }]}
        >
          <View
            ref={tabsRef}
            collapsable={false}
            accessibilityRole="tablist"
            style={{ flex: 1, flexDirection: "row", padding: INSET }}
          >
            {state.routes.map((route, i) => {
              const { options } = descriptors[route.key];
              // D-185: routes kept for deep links (budgets, goals) are not in the bar; while one is open, «المزيد» (their door) shows as the open tab.
              if (!BAR_TABS.includes(route.name)) return null;
              const current = state.index === i;
              const focused =
                current ||
                (route.name === "more" &&
                  !BAR_TABS.includes(state.routes[state.index].name));
              const title =
                typeof options.title === "string" ? options.title : route.name;
              const color = focused ? p.primary : p.onSurface;
              const onPress = () => {
                const e = emitter.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!current && !e.defaultPrevented) navigateToTab(route.key);
              };
              return (
                <Fragment key={route.key}>
                {route.name === ADD_BEFORE && addButton}
                <PressScale
                  testID={`tab.${route.name}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? title}
                  onPress={onPress}
                  onLongPress={() =>
                    emitter.emit({ type: "tabLongPress", target: route.key })
                  }
                  scaleTo={0.94}
                  outerStyle={{
                    flex: 1,
                    minHeight: TAB_BAR_HEIGHT - 2 * INSET,
                  }}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 1,
                    borderRadius: (TAB_BAR_HEIGHT - 2 * INSET) / 2,
                    backgroundColor: focused ? highlight : "transparent",
                  }}
                >
                  {options.tabBarIcon?.({ focused, color, size: IconSize.lg })}
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    style={{
                      fontFamily: Fonts.medium,
                      fontSize: Nav.label,
                      lineHeight: 15,
                      color,
                      paddingHorizontal: 2,
                    }}
                  >
                    {title}
                  </Text>
                </PressScale>
                </Fragment>
              );
            })}
          </View>
        </Shape>
      </View>
      {add.menu && (
        <AddMenu
          open={menuOpen}
          items={add.menu}
          focusKey={add.focusKey}
          onClose={() => setMenuOpen(false)}
          bottom={bottom}
          shell={shell}
          glass={glass}
        />
      )}
    </View>
  );
}

/** The add mark: a plus, or the × that closes the menu. */
function Cross({ color, open }: { color: string; open: boolean }) {
  return (
    <Svg
      width={IconSize.xl + 4}
      height={IconSize.xl + 4}
      viewBox="0 0 28 28"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Path
        d={open ? "M7 7l14 14M21 7L7 21" : "M14 4v20M4 14h20"}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/**
 * D-090 — the add panel. Not a copy of a menu list; three ideas of its own:
 * 1. It thinks first: a "best right now" card on top picks the one thing this
 *    person most likely came to add (this month's salary if it is missing, the
 *    weekly review on its day, otherwise an expense — with today's total).
 * 2. The rest are glass tiles in a two-column grid, all within the thumb's arc.
 * 3. It arrives alive: tiles spring in one after another while + turns into ×
 *    (static under Reduce Motion).
 * A long press opens it; a plain tap still adds what the open tab is about, so
 * logging an expense stays one tap.
 */
function AddMenu({
  open,
  items,
  focusKey,
  onClose,
  bottom,
  shell,
  glass,
}: {
  open: boolean;
  items: TabBarAddItem[];
  focusKey?: string;
  onClose: () => void;
  bottom: number;
  shell: ViewStyle;
  glass: boolean;
}) {
  const { p, s, money, rtl } = useUi();
  const st = useAppState();
  const reduced = useReducedMotion();
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!open) return;
    if (reduced) {
      anim.setValue(1);
      return;
    }
    anim.setValue(0);
    Animated.spring(anim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 14,
      bounciness: 7,
    }).start();
  }, [open, reduced, anim]);

  // The one thing most likely wanted now.
  const today = recentSpending(st).todayMinor;
  const focusItem = items.find((it) => it.key === focusKey);
  const smart: {
    key: string;
    icon: IconName;
    title: string;
    sub: string;
    go: () => void;
  } = focusItem
    ? {
        key: focusItem.key,
        icon: focusItem.icon,
        title: focusItem.label,
        sub: "",
        go: focusItem.onPress,
      }
    : isViewingCurrentMonth(st) && st.incomes.length === 0
      ? {
          key: "income",
          icon: "income",
          title: s.addIncome,
          sub: s.newMonthIncome,
          go: () => router.push("/income"),
        }
      : weeklyReviewDue(st)
        ? {
            key: "review",
            icon: "calendar",
            title: s.reviewReady,
            sub: s.reviewStart,
            go: () => router.push("/review"),
          }
        : {
            key: "expense",
            icon: "expense",
            title: s.addExpense,
            sub: today > 0 ? `${s.todayLabel} ${money(today)}` : s.nothingToday,
            go: () => router.push("/quick-add"),
          };
  const rest = items.filter((it) => it.key !== smart.key);

  // D-217: opaque — no translucency or blur behind the menu.
  const glassPanel: ViewStyle = {
    backgroundColor: p.dark ? Fixed.navDark : Fixed.white,
    borderWidth: 1,
    borderColor: p.dark ? withAlpha(Fixed.white, 0.1) : `rgba(${TONE.rgb},0.08)`,
    borderTopColor: p.dark ? withAlpha(Fixed.white, 0.24) : Fixed.white,
  };
  const rise = (i: number) => ({
    opacity: anim.interpolate({
      inputRange: [0, Math.min(0.2 + i * 0.1, 0.9), 1],
      outputRange: [0, 0, 1],
      extrapolate: "clamp",
    }),
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [18 + i * 6, 0],
        }),
      },
      {
        scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }),
      },
    ],
  });
  const pick = (go: () => void) => {
    haptic.tap();
    onClose();
    go();
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* A modal renders outside the app's root view, so it restates the reading direction. */}
      <View style={{ flex: 1, direction: rtl ? "rtl" : "ltr" }}>
        <Pressable
          testID="addMenu.backdrop"
          accessibilityLabel={s.addMenuClose}
          onPress={onClose}
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: p.dark
                ? Fixed.scrimNavDark
                : Fixed.scrimNavLight,
            },
          ]}
        />
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom,
            paddingHorizontal: Space.lg,
            alignItems: "center",
          }}
        >
          {/* The panel and its × are one modal group, so a screen reader reaches both. */}
          <View
            pointerEvents="box-none"
            accessibilityViewIsModal
            style={{
              width: "100%",
              maxWidth: MAX_WIDTH,
              alignItems: "flex-end",
              gap: Space.md,
            }}
          >
            <View
              testID="addMenu"
              style={{ width: "100%", maxWidth: 340, gap: Space.sm }}
            >
              {/* 1 — best right now: the deep-green card, the only filled one. */}
              <Animated.View style={rise(0)}>
                <PressScale
                  testID={`addMenu.smart.${smart.key}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.addMenuSmart}: ${smart.title}. ${smart.sub}`}
                  onPress={() => pick(smart.go)}
                  scaleTo={0.98}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: Space.md,
                    padding: Space.lg,
                    borderRadius: Radii.xl,
                    backgroundColor: p.hero,
                    ...Elevation.overlay,
                    shadowOpacity: 0.25,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: withAlpha(Fixed.white, 0.16),
                      borderWidth: 1,
                      borderColor: withAlpha(Fixed.white, 0.28),
                    }}
                  >
                    <Icon
                      name={smart.icon}
                      size={IconSize.lg}
                      color={p.onHero}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        ...Type.label,
                        color: p.heroAccent,
                      }}
                    >
                      {s.addMenuSmart}
                    </Text>
                    <Text
                      style={{
                        ...Type.subtitle,
                        color: p.onHero,
                      }}
                    >
                      {smart.title}
                    </Text>
                    {smart.sub !== "" && (
                      <Text
                        numberOfLines={2}
                        style={{
                          ...Type.small,
                          color: p.onHeroMuted,
                        }}
                      >
                        {smart.sub}
                      </Text>
                    )}
                  </View>
                </PressScale>
              </Animated.View>
              {/* 2 — everything else: glass tiles, two to a row. */}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: Space.sm,
                }}
              >
                {rest.map((it, i) => (
                  <Animated.View
                    key={it.key}
                    style={[{ width: "48.5%" }, rise(i + 1)]}
                  >
                    <PressScale
                      testID={`addMenu.${it.key}`}
                      accessibilityRole="button"
                      accessibilityLabel={it.label}
                      onPress={() => pick(it.onPress)}
                      scaleTo={0.95}
                      style={{
                        minHeight: 88,
                        padding: Space.md,
                        gap: Space.sm,
                        borderRadius: Radii.lg,
                        justifyContent: "space-between",
                        ...glassPanel,
                      }}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: p.primaryContainer,
                        }}
                      >
                        <Icon
                          name={it.icon}
                          size={IconSize.md}
                          color={p.onPrimaryContainer}
                        />
                      </View>
                      <Text
                        numberOfLines={2}
                        style={{
                          ...Type.label,
                          color: p.onSurface,
                        }}
                      >
                        {it.label}
                      </Text>
                    </PressScale>
                  </Animated.View>
                ))}
              </View>
            </View>
            <PressScale
              testID="addMenu.close"
              accessibilityRole="button"
              accessibilityLabel={s.addMenuClose}
              onPress={onClose}
              scaleTo={0.92}
              outerStyle={{ width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT }}
            >
              <Shape
                glass={glass}
                style={[
                  shell,
                  {
                    width: TAB_BAR_HEIGHT,
                    height: TAB_BAR_HEIGHT,
                    alignItems: "center",
                    justifyContent: "center",
                  },
                ]}
              >
                <Animated.View
                  style={{
                    transform: [
                      {
                        rotate: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: ["-90deg", "0deg"],
                        }),
                      },
                    ],
                  }}
                >
                  <Cross color={p.onSurface} open />
                </Animated.View>
              </Shape>
            </PressScale>
          </View>
        </View>
      </View>
    </Modal>
  );
}
