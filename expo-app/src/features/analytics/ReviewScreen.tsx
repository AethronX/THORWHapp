import { router } from 'expo-router';
import { useTrack } from '../../ui/useTrack';
import { useState } from 'react';
import { View } from 'react-native';

import { daysFor } from '../../domain/freedom';
import { freedom, isViewingCurrentMonth, upcoming, weekInReview, weekReviewExtras, type UpcomingPayment } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, CurrentMonthOnly, HeroPanel, Icon, Row, runGuarded, Screen, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { remindersAvailable, requestPermission } from '../../ui/notifier';
import { categoryLabel, formatPercent } from '../../ui/format';
import { IconSize, Space } from '../../ui/theme';

/** Payments due within this many days are "next week". */
const NEXT_DAYS = 7;

/**
 * The weekly review (D-075): two calm minutes when the weekend starts. The
 * week against the user's usual week (no blame either way), the change in
 * freedom days since the last review, what is due in the next 7 days, and,
 * when the week came in under the usual, moving the difference to savings.
 * "Review done" remembers the day and the streak of weekly reviews.
 */
export default function Review() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  useTrack('weekly_review_viewed');
  const [full, setFull] = useState(false);
  if (!isViewingCurrentMonth(st)) return <Screen testID="review">{<CurrentMonthOnly />}</Screen>;

  const w = weekInReview(st);
  const x = weekReviewExtras(st);
  const tipCat = x.tip ? st.categoriesById.get(x.tip.categoryId) : undefined;
  const tipText =
    x.tip && tipCat
      ? x.tip.kind === 'overBudget'
        ? s.reviewTipOver(categoryLabel(tipCat, s))
        : x.tip.kind === 'nearBudget'
          ? s.reviewTipNear(categoryLabel(tipCat, s))
          : s.reviewTipSetLimit(categoryLabel(tipCat, s))
      : null;
  const r = freedom(st).runway;
  const last = st.reviewLog.days;
  const top = w.top ? st.categoriesById.get(w.top.categoryId) : undefined;
  const under = w.verdict === 'under' && w.usualMinor != null ? w.usualMinor - w.spentMinor : 0;
  const underDays = under > 0 ? daysFor(under, r) : null;
  const due = upcoming(st, NEXT_DAYS);
  const dueLine = (x: UpcomingPayment) => {
    const cat = x.categoryId != null ? st.categoriesById.get(x.categoryId) : undefined;
    const line = s.glanceDueItem(x.name.trim() || (cat ? categoryLabel(cat, s) : ''), money(x.amountMinor), x.inDays);
    return x.kind === 'expected' ? s.glanceExpected(line) : line;
  };
  const versus =
    w.verdict === 'under' ? s.reviewUnder(money(under)) : w.verdict === 'over' && w.usualMinor != null ? s.reviewOver(money(w.spentMinor - w.usualMinor)) : w.verdict === 'usual' ? s.reviewUsual : x.direction ? null : s.reviewNoUsual;

  let change: string | null = null;
  if (r.status === 'ok') {
    if (last == null) change = s.reviewFreedomFirst;
    else if (r.days > last) change = s.reviewFreedomUp(s.freedomDays(r.days - last));
    else if (r.days < last) change = s.reviewFreedomDown(s.freedomDays(last - r.days));
    else change = s.reviewFreedomSame;
  }

  // The one improvement worth saying when the week was not under the usual (the saved card covers that case).
  const better = x.savings?.addedThisWeek ? s.reviewSavingsAdded : r.status === 'ok' && last != null && r.days > last ? change : null;

  /** Contextual opt-in (D-081): only the weekly reminder, and only after the user asks for it. */
  async function remindWeekly() {
    if (!(await requestPermission().catch(() => false))) return;
    const prefs = st.notifyPrefs;
    await runGuarded(() => c.setNotifyPrefs({ ...prefs, enabled: true, kinds: { ...prefs.kinds, weeklyReview: true } }), s.errGeneric);
    haptic.success();
  }

  async function done() {
    const ok = await runGuarded(() => c.completeWeeklyReview(r.status === 'ok' ? r.days : null), s.errGeneric);
    if (!ok) return;
    haptic.success();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Screen testID="review">
      <HeroPanel testID="review.week">
        <T variant="label" color={p.heroAccent}>
          {s.reviewTitle}
        </T>
        <T variant="display" color={p.onHero} testID="review.spent">
          {money(w.spentMinor)}
        </T>
        <T color={p.onHero}>{s.reviewSpent(s.txCount(w.count))}</T>
        {versus && (
          <T variant="subtitle" color={w.verdict === 'under' ? p.heroAccent : p.onHero} testID="review.versus">
            {versus}
          </T>
        )}
      </HeroPanel>

      {under > 0 && underDays != null && underDays > 0 && (
        <Card variant="tonal" testID="review.saved">
          <T>{s.reviewSaved(money(under), s.freedomDays(underDays))}</T>
          <Button icon="savings" label={s.reviewToGoals} onPress={() => router.push('/goals')} testID="review.toGoals" />
        </Card>
      )}

      {/* D-130: one result (above), one improvement, one suggestion; the rest is the full report, on request. */}
      {!(under > 0 && underDays != null && underDays > 0) && better && (
        <Card variant="tonal" testID="review.better">
          <T>{better}</T>
        </Card>
      )}
      {tipText && (
        <Card variant="tonal" title={s.reviewTipTitle} testID="review.tip">
          <T>{tipText}</T>
          <Button kind="text" icon="wallet" label={s.gReviewBudgets} onPress={() => router.push('/budgets')} testID="review.tip.open" style={{ alignSelf: 'flex-start' }} />
        </Card>
      )}

      <Button kind="text" icon={full ? 'close' : 'summary'} label={full ? s.reviewFullHide : s.reviewFull} onPress={() => setFull(!full)} testID="review.full" style={{ alignSelf: 'center' }} />
      {full && (
        <>
          {((x.direction && x.change != null) || (top && w.top)) && (
          <Card testID="review.more">
            {x.direction && x.change != null && (
              <T variant="small" muted testID="review.lastWeek">
                {s.reviewVsLastWeek(x.direction, formatPercent(Math.abs(x.change)))}
              </T>
            )}
            {top && w.top && (
              <T variant="small" muted testID="review.top">
                {s.reviewTop(categoryLabel(top, s), money(w.top.amountMinor))}
              </T>
            )}
          </Card>
          )}
        {(x.budgets || x.savings) && (
          <Card testID="review.progress">
            {x.budgets && (
              <View style={{ gap: Space.xs }}>
                <T variant="label" muted>
                  {s.reviewBudgetsTitle}
                </T>
                <T testID="review.budgets">{s.reviewBudgetsLine(x.budgets.within, x.budgets.total)}</T>
              </View>
            )}
            {x.savings && (
              <View style={{ gap: Space.xs }}>
                <T variant="label" muted>
                  {s.reviewSavingsTitle}
                </T>
                <T testID="review.savings">{s.reviewSavingsLine(money(x.savings.savedMinor), money(x.savings.targetMinor), formatPercent(x.savings.fraction))}</T>
                {x.savings.addedThisWeek && (
                  <T variant="small" color={p.positive} testID="review.savingsAdded">
                    {s.reviewSavingsAdded}
                  </T>
                )}
              </View>
            )}
          </Card>
        )}

        <Card title={s.freedomTitle} testID="review.freedom">
          {r.status === 'ok' ? (
            <View accessible accessibilityLabel={say([s.freedomDays(r.days), change].filter(Boolean).join(s.listSep))} style={{ gap: Space.xs }}>
              <T variant="amount" testID="review.freedom.days">
                {s.freedomDays(r.days)}
              </T>
              {change && (
                <T variant="small" color={last != null && r.days > last ? p.positive : p.onSurfaceMuted} testID="review.freedom.change">
                  {change}
                </T>
              )}
            </View>
          ) : (
            <T muted>{s.freedomNeedsData}</T>
          )}
          <Button kind="text" icon="freedom" label={s.freedomLadder} onPress={() => router.push('/freedom')} testID="review.openFreedom" style={{ alignSelf: 'flex-start' }} />
        </Card>

        <Card title={s.reviewNext} testID="review.next">
          {due.length ? (
            due.map((x, i) => (
              <Row key={`${x.kind}.${i}`} gap={Space.sm} style={{ alignItems: 'flex-start' }}>
                <Icon name="calendar" size={IconSize.md} color={p.primary} />
                <T style={{ flex: 1 }} testID={`review.due.${i}`}>
                  {dueLine(x)}
                </T>
              </Row>
            ))
          ) : (
            <T muted testID="review.nothingDue">
              {s.reviewNothingDue}
            </T>
          )}
        </Card>
        </>
      )}

      <View style={{ gap: Space.sm }}>
        <Button icon="check" label={s.reviewDone} onPress={done} testID="review.done" />
        {!st.notifyPrefs.enabled && remindersAvailable() && (
          <Button kind="text" icon="message" label={s.notifyRemindWeekly} onPress={remindWeekly} testID="review.remind" style={{ alignSelf: 'center' }} />
        )}
        {st.reviewLog.streak > 0 && (
          <T variant="small" muted center testID="review.streak">
            {s.reviewStreak(st.reviewLog.streak)}
          </T>
        )}
      </View>
    </Screen>
  );
}
