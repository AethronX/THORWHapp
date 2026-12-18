import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { cleanFriendNames, groupSummary, SPLIT_MAX_GROUPS } from '../../domain/split';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, EmptyState, Field, Icon, Row, runGuarded, Screen, T } from '../../ui/components';
import { Panel } from '../../ui/premium';
import { Amount } from '../../ui/amount';
import { IconSize, Space } from '../../ui/theme';

/** Names typed in one field: split on Arabic or Latin commas and new lines. */
export const splitNames = (raw: string) => cleanFriendNames(raw.split(/[,،\n]/));

/**
 * D-246 — «القَطّة»: the list of the user's groups. Each row answers the one thing that matters: does anyone owe
 * anyone, and how much is it for me.
 */
export default function SplitGroupsScreen() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const [draft, setDraft] = useState<{ name: string; friends: string } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const nameErr = submitted && draft && !draft.name.trim() ? s.splitErr.name : null;
  const friendsErr = submitted && draft && splitNames(draft.friends).length === 0 ? s.splitErr.friends : null;

  async function create() {
    setSubmitted(true);
    if (!draft || !draft.name.trim() || splitNames(draft.friends).length === 0) return;
    let id = '';
    const ok = await runGuarded(async () => {
      id = await c.createSplitGroup(draft.name, splitNames(draft.friends));
    }, s.errGeneric);
    if (ok) {
      setDraft(null);
      setSubmitted(false);
      router.push(`/group/${id}`);
    }
  }

  return (
    <Screen testID="groups">
      <T variant="small" muted>
        {s.splitHint}
      </T>
      {st.splitGroups.length === 0 && !draft ? <EmptyState icon="ciSuitcase" title={s.splitEmpty} body={s.splitEmptyBody} /> : null}

      {st.splitGroups.map((g) => {
        const x = groupSummary(g);
        const line = x.myNetMinor > 0 ? s.splitOwedYou(money(x.myNetMinor)) : x.myNetMinor < 0 ? s.splitYouOwe(money(-x.myNetMinor)) : s.splitEven;
        return (
          <Pressable key={g.id} onPress={() => router.push(`/group/${g.id}`)} accessibilityRole="button" accessibilityLabel={`${g.name}، ${line}`} testID={`groups.item.${g.id}`}>
            <Panel>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: Space.xxs }}>
                  <T variant="subtitle">{g.name}</T>
                  <T variant="small" muted>
                    {s.splitMembers(g.members.length)}
                  </T>
                </View>
                <Amount text={money(x.totalMinor)} size="row" />
                <Icon name="forward" size={IconSize.sm} weight="regular" color={p.onSurfaceMuted} />
              </Row>
              <T variant="small" color={x.myNetMinor > 0 ? p.positive : x.myNetMinor < 0 ? p.negative : p.onSurfaceMuted} testID={`groups.net.${g.id}`}>
                {line}
              </T>
            </Panel>
          </Pressable>
        );
      })}

      {draft ? (
        <Panel testID="groups.form">
          <T variant="subtitle">{s.splitNew}</T>
          <Field testID="groups.name" label={s.splitName} value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} maxLength={30} error={nameErr} />
          <Field testID="groups.friends" label={s.splitFriends} value={draft.friends} onChangeText={(v) => setDraft({ ...draft, friends: v })} maxLength={400} error={friendsErr} />
          <T variant="small" muted>
            {s.splitFriendsHint}
          </T>
          <Row style={{ flexWrap: 'wrap' }}>
            <Button label={s.splitCreate} onPress={create} testID="groups.create" />
            <Button kind="text" label={s.cancel} onPress={() => { setDraft(null); setSubmitted(false); }} testID="groups.cancel" />
          </Row>
        </Panel>
      ) : st.splitGroups.length < SPLIT_MAX_GROUPS ? (
        <Button label={s.splitNew} icon="add" onPress={() => setDraft({ name: '', friends: '' })} testID="groups.add" />
      ) : null}
    </Screen>
  );
}
