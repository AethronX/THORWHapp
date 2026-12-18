import { useState } from 'react';
import { View } from 'react-native';

import { parseAmount } from '../../core/amountParser';
import { addMonths, type YearMonth } from '../../core/dates';
import { JAMIYA_MAX, jamiyaProblem, jamiyaStatus, type Jamiya } from '../../domain/jamiya';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Chip, confirm, EmptyState, Field, IconButton, ProgressBar, Row, runGuarded, Screen, T } from '../../ui/components';
import { amountErrorText, currencySymbol, formatDateNear, formatMonth } from '../../ui/format';
import { Panel } from '../../ui/premium';
import { Amount } from '../../ui/amount';
import { Space } from '../../ui/theme';

const PAY_DAYS = [1, 5, 10, 15, 20, 25, 28];

type Draft = { id?: string; name: string; share: string; members: string; myTurn: string; start: YearMonth; payDay: number };

/**
 * D-245 — «الجمعية»: the user's rotating savings groups. Each card answers: what have I put in, when is my turn, and
 * where do I stand with the group today. The next share also shows in «الالتزامات» and is held back from «تقدر تصرف».
 */
export default function JamiyaScreen() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const thisMonth = { year: st.today.year, month: st.today.month };
  const blank: Draft = { name: '', share: '', members: '10', myTurn: '1', start: thisMonth, payDay: 1 };
  const [draft, setDraft] = useState<Draft | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const parsed = draft ? parseAmount(draft.share, st.currency) : null;
  const candidate = draft && parsed?.ok ? { name: draft.name, shareMinor: parsed.minor, members: Number(draft.members), myTurn: Number(draft.myTurn), payDay: draft.payDay } : null;
  const problem = draft ? (parsed && !parsed.ok ? 'share' : candidate ? jamiyaProblem(candidate) : 'share') : null;
  const err = (k: 'name' | 'members' | 'turn') => (submitted && problem === k ? s.jamErr[k] : null);

  async function save() {
    setSubmitted(true);
    if (!draft || !candidate || problem) return;
    const ok = await runGuarded(() => c.saveJamiya({ ...candidate, id: draft.id, start: draft.start }), s.errGeneric);
    if (ok) {
      setDraft(null);
      setSubmitted(false);
    }
  }

  async function remove(j: Jamiya) {
    const yes = await confirm({ title: s.jamRemoveConfirm(j.name), body: s.jamRemoveBody, confirmLabel: s.jamRemove, cancelLabel: s.cancel, destructive: true });
    if (yes) await runGuarded(() => c.removeJamiya(j.id), s.errGeneric);
  }

  const edit = (j: Jamiya) =>
    setDraft({ id: j.id, name: j.name, share: (j.shareMinor / 10 ** st.currency.exponent).toFixed(st.currency.exponent), members: String(j.members), myTurn: String(j.myTurn), start: j.start, payDay: j.payDay });

  return (
    <Screen testID="jamiya">
      <T variant="small" muted>
        {s.jamHint}
      </T>
      {st.jamiyas.length === 0 && !draft ? <EmptyState icon="ciHandshake" title={s.jamEmpty} body={s.jamEmptyBody} /> : null}

      {st.jamiyas.map((j) => {
        const x = jamiyaStatus(j, st.today);
        const early = j.myTurn <= Math.ceil(j.members / 2);
        return (
          <Panel key={j.id} testID={`jamiya.item.${j.id}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: Space.xxs }}>
                <T variant="subtitle">{j.name}</T>
                <T variant="small" muted>
                  {s.jamShareLine(money(j.shareMinor), j.members)}
                </T>
              </View>
              <IconButton icon="edit" label={s.edit} onPress={() => edit(j)} testID={`jamiya.edit.${j.id}`} />
            </Row>

            {/* The pot is the one main figure; where the user stands with the group is the line under it. */}
            <View style={{ gap: Space.xxs }} testID={`jamiya.payout.${j.id}`}>
              <T variant="small" muted>
                {x.monthsToPayout === null ? s.jamReceived : s.jamYourTurn}
              </T>
              <Amount text={money(x.payoutMinor)} size="section" color={x.monthsToPayout === null ? undefined : p.positive} />
              <T variant="small" muted>
                {x.monthsToPayout === null ? formatMonth(x.payoutMonth, st.locale) : x.monthsToPayout === 0 ? s.jamThisMonth : s.jamInMonths(x.monthsToPayout, formatMonth(x.payoutMonth, st.locale))}
              </T>
            </View>
            {x.positionMinor !== 0 ? (
              <Row style={{ justifyContent: 'space-between' }} testID={`jamiya.position.${j.id}`}>
                <T variant="small">{x.positionMinor > 0 ? s.jamHeld : s.jamOwe}</T>
                <Amount text={money(Math.abs(x.positionMinor))} size="row" />
              </Row>
            ) : null}

            <ProgressBar value={x.paidCount / j.members} label={s.jamPaid(x.paidCount, j.members)} />
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="small" muted testID={`jamiya.paid.${j.id}`}>
                {s.jamPaid(x.paidCount, j.members)}
              </T>
              <T variant="small" muted>
                {s.jamEnds(formatMonth(x.lastMonth, st.locale))}
              </T>
            </Row>
            {x.next ? (
              <T variant="small" testID={`jamiya.next.${j.id}`}>
                {s.jamNext(money(j.shareMinor), formatDateNear(x.next.day, st.locale, st.today))}
              </T>
            ) : (
              <T variant="small" color={p.positive}>
                {s.jamDone}
              </T>
            )}
            <T variant="small" muted>
              {early ? s.jamEarly : s.jamLate}
            </T>
            <Button kind="text" label={s.jamRemove} onPress={() => remove(j)} testID={`jamiya.remove.${j.id}`} style={{ alignSelf: 'flex-start' }} />
          </Panel>
        );
      })}

      {draft ? (
        <Panel testID="jamiya.form">
          <T variant="subtitle">{draft.id ? s.jamEditTitle : s.jamAdd}</T>
          <Field testID="jamiya.name" label={s.jamName} value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} maxLength={30} error={err('name')} />
          <Field
            testID="jamiya.share"
            label={s.jamShare}
            keyboardType="decimal-pad"
            value={draft.share}
            onChangeText={(v) => setDraft({ ...draft, share: v })}
            suffix={currencySymbol(st.currency, st.locale, st.classicSign)}
            error={submitted && parsed && !parsed.ok ? amountErrorText(parsed.error, st.currency, s) : null}
            ltr
          />
          <Row gap={Space.sm}>
            <View style={{ flex: 1 }}>
              <Field testID="jamiya.members" label={s.jamMembers} keyboardType="number-pad" value={draft.members} onChangeText={(v) => setDraft({ ...draft, members: v.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))) })} error={err('members')} ltr />
            </View>
            <View style={{ flex: 1 }}>
              <Field testID="jamiya.turn" label={s.jamTurn} keyboardType="number-pad" value={draft.myTurn} onChangeText={(v) => setDraft({ ...draft, myTurn: v.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))) })} error={err('turn')} ltr />
            </View>
          </Row>
          <T variant="label">{s.jamStart}</T>
          <Row gap={Space.sm}>
            <IconButton icon="back" label={s.prevMonth} onPress={() => setDraft({ ...draft, start: addMonths(draft.start, -1) })} testID="jamiya.start.prev" />
            <T variant="body" testID="jamiya.start">
              {formatMonth(draft.start, st.locale)}
            </T>
            <IconButton icon="forward" label={s.nextMonth} onPress={() => setDraft({ ...draft, start: addMonths(draft.start, 1) })} testID="jamiya.start.next" />
          </Row>
          <T variant="label">{s.jamPayDay}</T>
          <Row style={{ flexWrap: 'wrap' }} gap={Space.xs}>
            {PAY_DAYS.map((d) => (
              <Chip key={d} testID={`jamiya.day.${d}`} label={String(d)} selected={draft.payDay === d} onPress={() => setDraft({ ...draft, payDay: d })} />
            ))}
          </Row>
          <Row style={{ flexWrap: 'wrap' }}>
            <Button label={s.save} onPress={save} testID="jamiya.save" />
            <Button kind="text" label={s.cancel} onPress={() => { setDraft(null); setSubmitted(false); }} testID="jamiya.cancel" />
          </Row>
        </Panel>
      ) : st.jamiyas.length < JAMIYA_MAX ? (
        <Button label={s.jamAdd} icon="add" onPress={() => setDraft(blank)} testID="jamiya.add" />
      ) : null}
    </Screen>
  );
}
