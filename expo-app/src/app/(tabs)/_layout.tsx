import { router, Tabs } from "expo-router";
import type { ColorValue } from "react-native";

import { useUi } from "../../ui/AppContext";
import { PhIcon, type IconName } from "../../ui/icons";
import { NotificationSync } from "../../ui/NotificationSync";
import {
  FloatingTabBar,
  type TabBarAdd,
  type TabBarAddItem,
} from "../../ui/tabBar";
import { Fonts } from "../../ui/theme";

/** The testIDs the floating add buttons had before they moved into the bar (D-079). */
const FOCUS: Record<string, string> = {
  budgets: "budget",
  accounts: "account",
  goals: "goal",
};
const ADD_ID: Record<string, string> = {
  index: "dashboard.addExpense",
  expenses: "expenses.add",
};

/**
 * Five tabs (D-128, replaces D-116's three): home, transactions, budget,
 * goals and «ملفك». Everything else is one tap away in «ملفك». Active tab: duotone icon
 * D-220 (Apple HIG / Material 3): active = solid icon, inactive = outline icon.
 */
export default function TabsLayout() {
  const { s, p, rtl } = useUi();
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({
      focused,
      color,
      size,
    }: {
      focused: boolean;
      color: ColorValue;
      size: number;
    }) => (
      <PhIcon
        name={icon}
        size={size}
        color={String(color)}
        weight={focused ? "solid" : "regular"}
        fillOpacity={0.28}
        rtl={rtl}
      />
    ),
  });
  /** Everything you can add, on a long press of + (D-090). */
  const menu: TabBarAddItem[] = [
    {
      key: "expense",
      icon: "expense",
      label: s.addExpense,
      onPress: () => router.push("/quick-add"),
    },
    {
      key: "income",
      icon: "income",
      label: s.addIncome,
      onPress: () => router.push("/income"),
    },
    {
      // D-225: money back with no recorded purchase behind it (one with a purchase starts from that expense).
      key: "refund",
      icon: "download",
      label: s.refundNoExpense,
      onPress: () => router.push({ pathname: "/expense/[id]", params: { id: "new", refund: "0" } }),
    },
    {
      key: "goal",
      icon: "target",
      label: s.addGoal,
      onPress: () => router.push("/goal/new"),
    },
    {
      key: "budget",
      icon: "pie",
      label: s.addBudget,
      onPress: () => router.push("/budgets"),
    },
    {
      key: "account",
      icon: "wallet",
      label: s.accAdd,
      onPress: () => router.push("/accounts?add=1"),
    },
    {
      key: "debt",
      icon: "scales",
      label: s.addDebt,
      onPress: () => router.push("/debt/new"),
    },
  ];
  /** The add circle beside the tabs: an expense, with everything else on a long press. */
  const addFor = (route: string): TabBarAdd => ({
    label: s.addExpense,
    testID: ADD_ID[route] ?? "tabs.add",
    // D-186: on Budget and Accounts the + leads with that page's own add; a long press does it at once.
    onPress: () =>
      (FOCUS[route]
        ? menu.find((m) => m.key === FOCUS[route])?.onPress
        : undefined)?.() ?? router.push("/quick-add"),
    menu,
    focusKey: FOCUS[route],
  });
  /*
   * Apple's material on the navigation layer only (D-057): the bar floats over
   * content, which is exactly what it is designed for. Content stays opaque —
   * glass behind text is where it starts hurting readability. On anything
   * that cannot draw it, the bar is simply solid (src/ui/tabBar.tsx, D-079).
   */
  return (
    <>
      <NotificationSync />
      <Tabs
        tabBar={(props) => (
          <FloatingTabBar
            {...props}
            add={addFor(props.state.routes[props.state.index].name)}
          />
        )}
        screenOptions={{
          headerStyle: { backgroundColor: p.background },
          headerTintColor: p.onSurface,
          headerTitleStyle: { fontFamily: Fonts.medium, fontSize: 17 },
          headerShadowVisible: false,
          sceneStyle: { backgroundColor: p.background },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            ...tab(s.navHome, "home"),
            headerTitle: s.appTitle,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="expenses"
          options={{
            ...tab(s.navTransactions, "swap"),
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="budgets"
          options={{ ...tab(s.navBudget, "pie"), headerShown: false }}
        />
        <Tabs.Screen
          name="analytics"
          options={{ ...tab(s.navAnalytics, "bars"), headerShown: false }}
        />
        <Tabs.Screen
          name="accounts"
          options={{ ...tab(s.navAccounts, "wallet"), headerShown: false }}
        />
        <Tabs.Screen
          name="summary"
          options={{ ...tab(s.summaryTitle, "summary"), headerShown: false }}
        />
        <Tabs.Screen
          name="wealth"
          options={{ ...tab(s.navWealth, "coins"), headerShown: false }}
        />
        {/* D-185: the bar shows only BAR_TABS (ui/tabBar.tsx). Every other tab here is a real page reached from «ملفك» and from links; swapping a page into the bar is a one-line change in BAR_TABS. */}
        <Tabs.Screen
          name="goals"
          options={{ ...tab(s.navGoals, "goals"), headerShown: false }}
        />
        <Tabs.Screen
          name="more"
          options={{ ...tab(s.navMore, "person"), headerShown: false }}
        />
      </Tabs>
    </>
  );
}
