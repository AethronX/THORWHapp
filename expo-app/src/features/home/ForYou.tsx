import { router } from 'expo-router';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { FEED_TOPICS, type FeedTopic, interest } from '../../domain/feed';
import { type FeedItem, personalFeed } from '../../state/feed';
import { cycleDate } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Icon, IconChip, IconName, READABLE_WIDTH, Row, runGuarded, SectionHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { categoryLabel, formatDayShort, formatMonth } from '../../ui/format';
import { PressScale } from '../../ui/motion';
import { useGlassCard } from '../../ui/glass';
import { IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

const FEED_ICON: Record<FeedTopic, IconName> = { bills: 'calendar', budgets: 'hourglass', goals: 'target', spending: 'trendUp', saving: 'handCoins' };

/**
 * «For you» (D-063): the few looks-ahead that matter most to THIS person now,
 * as a swipeable row of cards. Ranked by urgency × money at stake × what they
 * open, learned on the device (domain/feed.ts). Each card says why it is
 * shown; "less like this" teaches it, except on urgent cards, which learning
 * never hides.
 */
export function ForYou() {
  const glass = useGlassCard();
  const st = useAppState();
  const c = useController();
  const { s, p, money, say, rtl } = useUi();
  const { width } = useWindowDimensions();
  const feed = personalFeed(st);
  if (!feed.length) return null;
  const full = Math.min(width, READABLE_WIDTH) - 2 * Space.gutter;
  // One card fills the row; several peek past the edge, which says "swipe".
  const cardWidth = feed.length === 1 ? full : Math.min(280, Math.round(full * 0.8));
  const cat = (id: number | null) => {
    const x = id != null ? st.categoriesById.get(id) : undefined;
    return x ? categoryLabel(x, s) : '';
  };
  const text = (it: FeedItem): string => {
    switch (it.kind) {
      case 'due': {
        const line = s.glanceDueItem(it.pay.name.trim() || cat(it.pay.categoryId), money(it.pay.amountMinor), it.pay.inDays);
        return it.pay.kind === 'expected' ? s.glanceExpected(line) : line;
      }
      case 'runout':
        return s.feedRunout(cat(it.categoryId), formatDayShort(cycleDate(st, it.day), st.locale));
      case 'eta':
        return it.onTime ? s.feedEta(it.name, formatMonth(it.month, st.locale)) : s.feedEtaLate(it.name, formatMonth(it.month, st.locale));
      case 'forecast':
        return it.forecastMinor > it.incomeMinor ? s.feedForecastOver(money(it.forecastMinor - it.incomeMinor)) : s.feedForecastLeft(money(it.incomeMinor - it.forecastMinor));
      case 'leak':
        return s.feedLeak(it.label, money(it.annualMinor));
    }
  };
  const go = (it: FeedItem) => {
    switch (it.kind) {
      case 'due':
        return it.pay.kind === 'debt' ? router.push('/wealth') : it.pay.kind === 'jamiya' ? router.push('/jamiya') : router.navigate('/expenses');
      case 'runout':
        // The list, not the editor: the row shows the run-out line; one more tap edits.
        return router.push('/budgets');
      case 'eta':
        return router.navigate('/goals');
      case 'forecast':
        return router.navigate('/analytics');
      case 'leak':
        return router.push('/money');
    }
  };
  // Shown back to the user: what the feed believes they care about.
  const learned = FEED_TOPICS.map((t) => ({ t, w: interest(st.feedPrefs, t) }))
    .filter((x) => x.w >= 1.2)
    .sort((a, b) => b.w - a.w)
    .slice(0, 2);
  const reset = Object.keys(st.feedPrefs.topics).length > 0 || Object.keys(st.feedPrefs.hidden).length > 0;
  return (
    <View testID="home.foryou" style={{ gap: Space.md }}>
      <SectionHeader
        title={s.feedTitle}
        action={
          reset ? (
            <Pressable testID="home.foryou.reset" accessibilityRole="button" hitSlop={Space.sm} onPress={() => runGuarded(() => c.feedReset(), s.errGeneric)} style={{ paddingVertical: Space.xxs }}>
              <T variant="label" color={p.primary}>
                {s.feedReset}
              </T>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -Space.gutter }} contentContainerStyle={{ paddingHorizontal: Space.gutter, paddingBottom: Space.xs, gap: Space.md }}>
        {feed.map((r, i) => {
          const line = text(r.item);
          const tone = r.urgent ? p.warning : p.primary;
          // One card look for every item (home plan H3); urgency is a short edge mark and the chip's tone, not a full fill.
          return (
            <View
              key={r.item.id}
              style={{
                width: cardWidth,
                borderRadius: Radii.lg,
                ...glass,
              }}
            >
              {r.urgent && (
                <View
                  testID={`home.foryou.${i}.urgent`}
                  // Physical side, not `start`: react-native-web maps logical sides physically inside an RTL view.
                  style={{ position: 'absolute', top: Space.lg, bottom: Space.lg, width: 3, borderRadius: 2, backgroundColor: p.warning, ...(rtl ? { right: 0 } : { left: 0 }) }}
                />
              )}
              <PressScale
                outerStyle={{ flex: 1 }}
                style={{ flex: 1, padding: Space.lg, gap: Space.md, minHeight: 168 }}
                testID={`home.foryou.${i}`}
                accessibilityRole="button"
                accessibilityLabel={say(`${line}. ${s.feedWhy[r.reason]}`)}
                onPress={() => {
                  haptic.tap();
                  runGuarded(() => c.feedLearn(r.item.topic, 'open'), s.errGeneric);
                  go(r.item);
                }}
              >
                <IconChip icon={FEED_ICON[r.item.topic]} tone={r.urgent ? 'warning' : 'brand'} />
                <View style={{ flex: 1 }}>
                  <T variant="subtitle" testID={`home.foryou.${i}.text`}>
                    {line}
                  </T>
                </View>
                <Row gap={Space.xs}>
                  <Icon name={r.reason === 'interest' ? 'tip' : r.reason === 'soon' ? 'calendar' : r.reason === 'big' ? 'coins' : 'trendUp'} size={IconSize.xs} weight="regular" color={tone} />
                  <View style={{ flex: 1 }}>
                    <T variant="small" color={r.urgent ? p.warning : p.textSubtle} testID={`home.foryou.${i}.why`}>
                      {s.feedWhy[r.reason]}
                    </T>
                  </View>
                </Row>
              </PressScale>
              {!r.urgent && (
                <Pressable
                  testID={`home.foryou.${i}.less`}
                  accessibilityRole="button"
                  accessibilityLabel={s.feedLessLabel(line)}
                  onPress={() => {
                    haptic.tick();
                    runGuarded(() => c.feedLearn(r.item.topic, 'less', r.item.id), s.errGeneric);
                  }}
                  // Physical side, not `end`: react-native-web maps `end` to the right even inside an RTL view.
                  style={{ position: 'absolute', top: Space.xs, ...(rtl ? { left: Space.xs } : { right: Space.xs }), width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill }}
                >
                  <Icon name="eyeOff" size={IconSize.md} weight="regular" color={p.textSubtle} />
                </Pressable>
              )}
            </View>
          );
        })}
      </ScrollView>
      {learned.length > 0 && (
        <Row gap={Space.xs}>
          <Icon name="tip" size={IconSize.xs} color={p.primary} />
          <View style={{ flex: 1 }}>
            <T variant="small" muted testID="home.foryou.learned">
              {s.feedLearned(learned.map((x) => s.feedTopic[x.t]).join(s.listSep))}
            </T>
          </View>
        </Row>
      )}
    </View>
  );
}

// -- week ---------------------------------------------------------------------
