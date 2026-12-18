import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { parseAmount } from '../../core/amountParser';
import { balances, expenseProblem, groupSummary, ME, settlePlan, shares, type SplitGroup, type Transfer } from '../../domain/split';
import type { Strings } from '../../ui/i18n';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Chip, confirm, EmptyState, Field, Row, runGuarded, Screen, T, Toggle } from '../../ui/components';
import { amountErrorText, categoryLabel, currencySymbol } from '../../ui/format';
import { MetricTile, Panel } from '../../ui/premium';
import { Amount } from '../../ui/amount';
import { Space } from '../../ui/theme';

type Draft = { title: string; amount: string; paidBy: string; among: string[]; mine: boolean; categoryId: number | null };

/** The polite summary sent to the friends' chat: total, then who sends whom what (or that all is settled). */
export function splitMessage(g: SplitGroup, s: Strings, money: (minor: number) => string): string {
  const name = (id: string) => g.members.find((m) => m.id === id)?.name || s.splitMe;
  const plan = settlePlan(g);
  const lines = plan.map((t) =>
    t.from === ME ? s.splitMsgIPay(name(t.to), money(t.amountMinor)) : t.to === ME ? s.splitMsgPaysMe(name(t.from), money(t.amountMinor)) : s.splitMsgLine(name(t.from), name(t.to), money(t.amountMinor)),
  );
  return [s.splitMsgHead(g.name), s.splitMsgTotal(money(groupSummary(g).totalMinor)), '', ...(lines.length ? lines : [s.splitMsgEven]), '', s.splitMsgThanks].join('\n');
}

/**
 * D-246 — one «القَطّة» group: where the user stands, the fewest transfers to settle it, the costs, and a ready
 * summary to send. A cost can be «عليّ» (a treat): it stays on the payer alone.
 */
export default function SplitGroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const g = st.splitGroups.find((x) => x.id === id);
  const active = st.categories.filter((x) => !x.archived);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!g) {
    return (
      <Screen testID="group">
        <EmptyState icon="ciSuitcase" title={s.splitNotFound} />
      </Screen>
    );
  }
  const group = g;
  const order = g.members.map((m) => m.id);
  const name = (mid: string) => g.members.find((m) => m.id === mid)?.name || s.splitMe;
  const sum = groupSummary(g);
  const net = balances(g);
  const plan = settlePlan(g);

  const parsed = draft ? parseAmount(draft.amount, st.currency) : null;
  const candidate = draft && parsed?.ok ? { title: draft.title, amountMinor: parsed.minor, paidBy: draft.paidBy, among: draft.among } : null;
  const problem = draft ? (parsed && !parsed.ok ? 'amount' : candidate ? expenseProblem(g, candidate) : 'amount') : null;
  const treat = !!draft && draft.among.length === 1 && draft.among[0] === draft.paidBy;
  const each = candidate && !problem ? shares(candidate, order) : null;

  const blank = (): Draft => ({ title: '', amount: '', paidBy: ME, among: [...order], mine: true, categoryId: active[0]?.id ?? null });

  async function save() {
    setSubmitted(true);
    if (!draft || !candidate || problem) return;
    const mine = draft.mine && draft.categoryId !== null ? { categoryId: draft.categoryId } : null;
    const ok = await runGuarded(() => c.addSplitExpense(group.id, candidate, mine), s.errGeneric);
    if (ok) {
      setDraft(null);
      setSubmitted(false);
    }
  }

  const settle = (t: Transfer) => runGuarded(() => c.settleSplit(group.id, t), s.errGeneric);

  async function removeCost(eid: string, title: string) {
    const yes = await confirm({ title: s.splitRemoveCostConfirm(title), body: s.splitRemoveCostBody, confirmLabel: s.splitRemoveCost, cancelLabel: s.cancel, destructive: true });
    if (yes) await runGuarded(() => c.removeSplitExpense(group.id, eid), s.errGeneric);
  }

  async function removeGroup() {
    const yes = await confirm({ title: s.splitDeleteConfirm(group.name), body: s.splitDeleteBody, confirmLabel: s.splitDelete, cancelLabel: s.cancel, destructive: true });
    if (!yes) return;
    const ok = await runGuarded(() => c.deleteSplitGroup(group.id), s.errGeneric);
    if (ok && router.canGoBack()) router.back();
  }

  const toggleAmong = (mid: string) => {
    if (!draft) return;
    const has = draft.among.includes(mid);
    setDraft({ ...draft, among: has ? draft.among.filter((x) => x !== mid) : order.filter((x) => x === mid || draft.among.includes(x)) });
  };
  const fieldErr = (k: 'title' | 'among') => (submitted && problem === k ? s.splitErr[k] : null);
  const myLine = sum.myNetMinor > 0 ? s.splitOwedYou(money(sum.myNetMinor)) : sum.myNetMinor < 0 ? s.splitYouOwe(money(-sum.myNetMinor)) : s.splitEven;

  return (
    <Screen testID="group">
      <T variant="title">{g.name}</T>
      <Row gap={Space.sm} style={{ alignItems: 'stretch' }}>
        <View style={{ flex: 1 }}>
          <MetricTile solid label={s.splitTotal} value={money(sum.totalMinor)} testID="group.total" />
        </View>
        <View style={{ flex: 1 }}>
          <MetricTile solid label={s.splitMyShare} value={money(sum.myShareMinor)} testID="group.myShare" />
        </View>
      </Row>
      <T variant="body" color={sum.myNetMinor > 0 ? p.positive : sum.myNetMinor < 0 ? p.negative : p.onSurfaceMuted} testID="group.net">
        {myLine}
      </T>

      {plan.length > 0 ? (
        <Panel testID="group.plan">
          <T variant="subtitle">{s.splitPlan}</T>
          <T variant="small" muted>
            {s.splitPlanHint}
          </T>
          {plan.map((t) => (
            <Row key={`${t.from}-${t.to}`} style={{ justifyContent: 'space-between' }} testID={`group.plan.${t.from}.${t.to}`}>
              <View style={{ flex: 1, gap: Space.xxs }}>
                <T variant="body">{s.splitPays(name(t.from), name(t.to))}</T>
                <Amount text={money(t.amountMinor)} size="row" />
              </View>
              <Button size="sm" kind="outlined" label={s.splitPaid} onPress={() => settle(t)} accessibilityLabel={s.splitPaidA11y(name(t.from), name(t.to), money(t.amountMinor))} testID={`group.settle.${t.from}.${t.to}`} />
            </Row>
          ))}
        </Panel>
      ) : null}

      {g.expenses.length > 0 ? (
        <Panel testID="group.balances">
          <T variant="subtitle">{s.splitBalances}</T>
          {g.members.map((m) => {
            const v = net.get(m.id) ?? 0;
            return (
              <Row key={m.id} style={{ justifyContent: 'space-between' }} testID={`group.bal.${m.id}`}>
                <T variant="body">{name(m.id)}</T>
                <T variant="small" color={v > 0 ? p.positive : v < 0 ? p.negative : p.onSurfaceMuted}>
                  {v === 0 ? s.splitEven : `${v > 0 ? s.splitGets : s.splitOwes} ${money(Math.abs(v))}`}
                </T>
              </Row>
            );
          })}
        </Panel>
      ) : null}

      <Button kind="outlined" icon="share" label={s.splitShare} onPress={() => Share.share({ message: splitMessage(g, s, (m) => money(m)) }).catch(() => undefined)} testID="group.share" />

      {draft ? (
        <Panel testID="group.form">
          <T variant="subtitle">{s.splitAddCost}</T>
          <Field testID="group.cost.title" label={s.splitCostTitle} value={draft.title} onChangeText={(v) => setDraft({ ...draft, title: v })} maxLength={40} error={fieldErr('title')} />
          <Field
            testID="group.cost.amount"
            label={s.splitAmount}
            keyboardType="decimal-pad"
            value={draft.amount}
            onChangeText={(v) => setDraft({ ...draft, amount: v })}
            suffix={currencySymbol(st.currency, st.locale, st.classicSign)}
            error={submitted && parsed && !parsed.ok ? amountErrorText(parsed.error, st.currency, s) : null}
            ltr
          />
          <T variant="label">{s.splitPaidBy}</T>
          <Row style={{ flexWrap: 'wrap' }} gap={Space.xs}>
            {g.members.map((m) => (
              <Chip key={m.id} testID={`group.payer.${m.id}`} label={name(m.id)} selected={draft.paidBy === m.id} onPress={() => setDraft({ ...draft, paidBy: m.id, among: treat ? [m.id] : draft.among })} />
            ))}
          </Row>
          <T variant="label">{s.splitAmong}</T>
          <Row style={{ flexWrap: 'wrap' }} gap={Space.xs}>
            <Chip testID="group.treat" icon="ciGift" label={s.splitTreat} selected={treat} onPress={() => setDraft({ ...draft, among: treat ? [...order] : [draft.paidBy] })} />
            {g.members.map((m) => (
              <Chip key={m.id} testID={`group.among.${m.id}`} label={name(m.id)} selected={!treat && draft.among.includes(m.id)} onPress={() => (treat ? setDraft({ ...draft, among: [m.id] }) : toggleAmong(m.id))} />
            ))}
          </Row>
          {fieldErr('among') ? (
            <T variant="small" color={p.negative}>
              {fieldErr('among')}
            </T>
          ) : null}
          <T variant="small" muted testID="group.cost.each">
            {treat ? s.splitTreatHint : each && each.size > 0 ? s.splitEach(money(Math.floor((candidate?.amountMinor ?? 0) / each.size))) : ''}
          </T>
          {draft.among.includes(ME) && active.length > 0 ? (
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="body">{s.splitMine}</T>
                  <T variant="small" muted>
                    {s.splitMineHint}
                  </T>
                </View>
                <Toggle testID="group.mine" value={draft.mine} onValueChange={(v) => setDraft({ ...draft, mine: v })} accessibilityLabel={s.splitMine} />
              </Row>
              {draft.mine ? (
                <Row style={{ flexWrap: 'wrap' }} gap={Space.xs}>
                  {active.map((x) => (
                    <Chip key={x.id} testID={`group.cat.${x.id}`} label={categoryLabel(x, s)} selected={draft.categoryId === x.id} onPress={() => setDraft({ ...draft, categoryId: x.id })} />
                  ))}
                </Row>
              ) : null}
            </>
          ) : null}
          <Row style={{ flexWrap: 'wrap' }}>
            <Button label={s.save} onPress={save} testID="group.cost.save" />
            <Button kind="text" label={s.cancel} onPress={() => { setDraft(null); setSubmitted(false); }} testID="group.cost.cancel" />
          </Row>
        </Panel>
      ) : (
        <Button label={s.splitAddCost} icon="add" onPress={() => setDraft(blank())} testID="group.addCost" />
      )}

      {g.expenses.length > 0 ? (
        <Panel testID="group.costs">
          <T variant="subtitle">{s.splitCosts}</T>
          {[...g.expenses].reverse().map((e) => (
            <Row key={e.id} style={{ justifyContent: 'space-between' }} testID={`group.cost.${e.id}`}>
              <View style={{ flex: 1, gap: Space.xxs }}>
                <T variant="body">{e.title}</T>
                <T variant="small" muted>
                  {s.splitCostLine(name(e.paidBy), e.among.length === 1 && e.among[0] === e.paidBy ? 0 : e.among.length)}
                </T>
              </View>
              <Amount text={money(e.amountMinor)} size="row" />
              <Button size="sm" kind="text" label={s.splitRemoveCost} onPress={() => removeCost(e.id, e.title)} testID={`group.cost.remove.${e.id}`} />
            </Row>
          ))}
        </Panel>
      ) : null}

      <Button kind="danger" icon="delete" label={s.splitDelete} onPress={removeGroup} testID="group.delete" />
    </Screen>
  );
}
