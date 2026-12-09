import { useState } from 'react';
import { View } from 'react-native';

import { useTrack } from '../../ui/useTrack';
import { safeToSpend } from '../../state/selectors';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, EmptyState, Row, runGuarded, Screen, T } from '../../ui/components';
import { AmountEditor } from '../../ui/InlineEditor';
import { formatDateNear } from '../../ui/format';
import { Radii, Space } from '../../ui/theme';

/** Below this many expenses in the month, the figure is flagged as resting on thin data. */
const THIN_DATA = 5;

/**
 * "Why this number?" (FINANCIAL_INTEGRITY F-21). The home headline, taken
 * apart line by line: each line says where it comes from (entered, recorded,
 * owed, planned), so the user can check it instead of trusting it. It reads
 * the same `safeToSpend` selector as the home screen — one source, no second
 * formula that could drift.
 */
export default function Why() {
  const st = useAppState();
  const c = useController();
  const { s, p, money, say } = useUi();
  useTrack('financial_insight_viewed');
  const [editing, setEditing] = useState(false);
  const safe = safeToSpend(st);
  if (!safe)
    return (
      <Screen testID="why">
        <EmptyState icon="info" title={s.whyTitle} body={s.todayBasis} testID="why.empty" />
      </Screen>
    );

  const left = safe.availableMinor - safe.spentMinor - safe.reservedMinor - safe.plannedSavingMinor;
  const tag = (text: string, color: string) => (
    <View style={{ alignSelf: 'flex-start', backgroundColor: p.surfaceMuted, borderRadius: Radii.sm, paddingHorizontal: Space.sm, paddingVertical: 2 }}>
      <T variant="small" color={color}>
        {text}
      </T>
    </View>
  );
  const line = (testID: string, label: string, amount: string, source: string | null, color: string, strong = false) => (
    <View
      key={testID}
      testID={testID}
      accessible
      accessibilityLabel={say(`${label}${amount ? `: ${amount}` : ''}${source ? `${s.listSep}${source}` : ''}`)}
      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Space.sm, paddingVertical: Space.sm, borderBottomWidth: 1, borderBottomColor: p.outline }}
    >
      <View style={{ flex: 1, gap: Space.xxs }}>
        <T variant={strong ? 'label' : 'body'}>{label}</T>
        {source && tag(source, color)}
      </View>
      {amount ? <T variant="label">{amount}</T> : null}
    </View>
  );

  return (
    <Screen testID="why">
      <Card testID="why.lines">
        {line('why.income', s.whyIncome, `+ ${money(safe.incomeMinor)}`, s.whyTagEntered, p.positive)}
        {(safe.carriedMinor > 0 || st.carryManual) && line('why.carried', s.carriedOver, `+ ${money(safe.carriedMinor)}`, st.carryManual ? s.carryManualTag : s.whyTagCarried, p.positive)}
        {line('why.spent', s.whySpent, `− ${money(safe.spentMinor)}`, s.whyTagRecorded(safe.expenseCount), p.primary)}
        {safe.reserved.map((r, i) => line(`why.reserved.${i}`, s.whyReserved(r.name, formatDateNear(r.day, st.locale, st.today)), `− ${money(r.amountMinor)}`, s.whyTagOwed, p.negative))}
        {safe.plannedSavingMinor > 0 && line('why.saving', s.whySaving, `− ${money(safe.plannedSavingMinor)}`, s.whyTagPlan, p.primary)}
        {line('why.left', s.whyRemaining, money(Math.max(0, left)), null, p.onSurface, true)}
        {line('why.days', s.whyDays(safe.daysLeft), '', null, p.onSurface)}
        <View
          accessible
          accessibilityLabel={say(`${s.whyResult}: ${money(safe.perDayMinor)}`)}
          style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: Space.sm }}
          testID="why.result"
        >
          <T variant="title">{s.whyResult}</T>
          <T variant="title" color={p.primary}>
            {money(safe.perDayMinor)}
          </T>
        </View>
      </Card>
      {/* D-153: the carried-over amount is the one input the user may overrule. */}
      {editing ? (
        <AmountEditor
          testID="carry.editor"
          title={s.carryEditTitle}
          initialMinor={st.carryOverMinor}
          allowEmpty
          onSave={async (minor) => {
            await runGuarded(() => c.setCarryOver(st.month, minor), s.errGeneric);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <Row gap={Space.sm} style={{ flexWrap: 'wrap' }}>
          <Button kind="tonal" label={s.carryEdit} onPress={() => setEditing(true)} testID="carry.edit" />
          {st.carryManual && <Button kind="text" label={s.carryAuto} onPress={() => runGuarded(() => c.setCarryOver(st.month, null), s.errGeneric)} testID="carry.auto" />}
        </Row>
      )}
      <Row gap={Space.sm}>
        <Card style={{ flex: 1 }} testID="why.data">
          <T variant="small" muted>
            {s.whyDataLabel}
          </T>
          <T variant="label" color={safe.expenseCount < THIN_DATA ? p.warning : p.positive}>
            {safe.expenseCount < THIN_DATA ? s.whyDataLow(safe.expenseCount) : s.whyDataOk(safe.expenseCount)}
          </T>
        </Card>
        <Card style={{ flex: 1 }} testID="why.review">
          <T variant="small" muted>
            {s.whyReviewLabel}
          </T>
          <T variant="label">{s.whyReview}</T>
        </Card>
      </Row>
    </Screen>
  );
}
