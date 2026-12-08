import { router, Tabs } from "expo-router";
import type { ColorValue } from "react-native";

import { useUi } from "../../ui/AppContext";
import { PhIcon, type IconName } from "../../ui/icons";
import { NotificationSync } from "../../ui/NotificationSync";
import { FloatingTabBar, type TabBarAdd, type TabBarAddItem } from "../../ui/tabBar";
import { Fonts } from "../../ui/theme";

/** The testIDs the floating add buttons had before they moved into the bar (D-079). */
const ADD_ID: Record<string, string> = {
  index: "dashboard.addExpense",
  expenses: "expenses.add",
  goals: "goals.add",
};

/**
 * Five tabs max (Material / iOS HIG guidance). Active tab: duotone icon with
 * a stronger fill; inactive: light line icon. The savings calculator lives
 * under Goals (`/plan`) instead of taking a sixth tab.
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
        weight={focused ? "duotone" : "regular"}
        fillOpacity={0.28}
        rtl={rtl}
      />
    ),
  });
  /** The add circle beside the tabs: a goal on Goals, an expense everywhere else. */
  /** Everything you can add, on a long press of + (D-090). */
  const menu: TabBarAddItem[] = [
    { key: "expense", icon: "expense", label: s.addExpense, onPress: () => router.push("/quick-add") },
    { key: "income", icon: "income", label: s.addIncome, onPress: () => router.push("/income") },
    { key: "sms", icon: "message", label: s.bankSmsEntry, onPress: () => router.push("/bank-sms") },
    { key: "goal", icon: "target", label: s.addGoal, onPress: () => router.push("/goal/new") },
    { key: "budget", icon: "wallet", label: s.addBudget, onPress: () => router.push("/budgets") },
    { key: "debt", icon: "scales", label: s.addDebt, onPress: () => router.push("/debt/new") },
  ];
  const addFor = (route: string): TabBarAdd =>
    route === "goals"
      ? {
          label: s.addGoal,
          testID: ADD_ID.goals,
          onPress: () => router.push("/goal/new"),
          menu,
        }
      : {
          label: s.addExpense,
          testID: ADD_ID[route] ?? "tabs.add",
          onPress: () => router.push("/quick-add"),
          menu,
        };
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
          options={{ ...tab(s.navExpenses, "expenses"), headerShown: false }}
        />
        <Tabs.Screen
          name="analytics"
          options={{ ...tab(s.navAnalytics, "analytics"), headerShown: false }}
        />
        <Tabs.Screen
          name="goals"
          options={{ ...tab(s.navGoals, "goals"), headerShown: false }}
        />
        <Tabs.Screen name="settings" options={{ ...tab(s.navSettings, "settings"), headerShown: false }} />
      </Tabs>
    </>
  );
}
