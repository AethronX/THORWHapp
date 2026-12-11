import { useState } from "react";
import { Share, View } from "react-native";
import {
  bestStreak,
  challengeCode,
  challengeProgress,
  readCode,
} from "../../domain/challenge";
import { dayKey } from "../../core/dates";
import { recordingStreak } from "../../domain/persona";
import { useAppState, useController, useUi } from "../../ui/AppContext";
import { Button, Card, Field, Icon, runGuarded, Screen, T } from "../../ui/components";
import { haptic } from "../../ui/feedback";
import { FLAME, FlameGlyph } from "../../ui/Flame";
import { dark, IconSize, Radii, Space } from "../../ui/theme";

const DOT = 36;

/**
 * D-200 — the 7-day challenge with friends. No server and no accounts: a
 * challenge is a start date, and its 4-digit code (DDMM) is all a friend needs
 * to join the same seven-day window. Each person counts their own days on their
 * own phone, and they compare by sharing a line («٥ من ٧، وأنت كم؟»). No amount
 * ever leaves the phone.
 */
export default function ChallengeScreen() {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const fl = p === dark ? FLAME.dark : FLAME.light; // D-202
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ch = st.challenge;
  // D-206: the record to beat lives here now, not on Home.
  const best = bestStreak(st.history, st.restDays);
  const streak = recordingStreak(st.history, st.today, st.restDays);
  const record = best >= 3 && streak > 0 && streak >= best ? s.recordOn : best >= 3 && best > streak ? s.recordBeat(best, best + 1 - streak) : null;
  const recordLine = record ? (
    <T variant="small" muted center testID="challenge.record">
      {record}
    </T>
  ) : null;

  const share = (message: string) =>
    Share.share({ message }).catch(() => undefined);

  const start = async () => {
    const next = { start: dayKey(st.today) };
    await runGuarded(() => c.setChallenge(next), s.errGeneric);
    haptic.success();
    await share(s.challengeInviteText(challengeCode(next)));
  };

  const join = async () => {
    const r = readCode(code, st.today);
    if (!r.ok) {
      setError(r.reason === "ended" ? s.challengeEnded : s.challengeInvalid);
      haptic.warning();
      return;
    }
    setError(null);
    setCode("");
    await runGuarded(() => c.setChallenge(r.challenge), s.errGeneric);
    haptic.success();
  };

  if (!ch) {
    return (
      <Screen testID="challenge">
        {recordLine}
        <Card>
          <View style={{ alignItems: "center", gap: Space.sm }}>
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: p.accentContainer,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="trophy" size={IconSize.xl} color={p.accentText} />
            </View>
            <T variant="title" style={{ textAlign: "center" }}>
              {s.challengeInvite}
            </T>
            <T muted style={{ textAlign: "center" }}>
              {s.challengeHow}
            </T>
          </View>
          <Button
            icon="share"
            label={s.challengeStart}
            onPress={start}
            testID="challenge.start"
          />
        </Card>
        <Card title={s.challengeJoinLabel}>
          <Field
            label={s.challengeCode}
            value={code}
            onChangeText={(t) => {
              setCode(t);
              setError(null);
            }}
            keyboardType="number-pad"
            maxLength={6}
            ltr
            error={error}
            testID="challenge.code"
          />
          <Button
            kind="tonal"
            label={s.challengeJoin}
            onPress={join}
            disabled={code.trim().length === 0}
            testID="challenge.join"
          />
        </Card>
      </Screen>
    );
  }

  const prog = challengeProgress(ch, st.history, st.restDays, st.today);
  const myCode = challengeCode(ch);
  return (
    <Screen testID="challenge">
      {recordLine}
      <Card>
        <View style={{ alignItems: "center", gap: Space.xs }}>
          <Icon name="trophy" size={IconSize.xl} color={p.accentText} />
          <T variant="display" testID="challenge.score">
            {s.challengeScore(prog.score)}
          </T>
          <T muted testID="challenge.day">
            {prog.finished
              ? prog.perfect
                ? s.challengeDonePerfect
                : s.challengeDone(prog.score)
              : s.challengeDay(prog.dayNo)}
          </T>
        </View>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginTop: Space.sm,
          }}
        >
          {prog.days.map((d) => (
            <View
              key={d.key}
              testID={d.counted ? "challenge.day.counted" : undefined}
              style={{
                width: DOT,
                height: DOT,
                borderRadius: DOT / 2,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: d.counted
                  ? fl.container
                  : d.future
                    ? "transparent"
                    : p.surfaceMuted,
                borderWidth: d.isToday ? 3 : d.future ? 1 : 0,
                borderColor: d.isToday ? (d.counted ? fl.ring : p.primary) : p.outline,
              }}
            >
              {d.counted ? (
                <FlameGlyph size={IconSize.lg} outer={fl.outer} core={fl.core} />
              ) : null}
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <View
          style={{
            alignItems: "center",
            gap: Space.xxs,
            paddingVertical: Space.sm,
            borderRadius: Radii.md,
            backgroundColor: p.surfaceMuted,
          }}
        >
          <T variant="small" muted>
            {s.challengeCode}
          </T>
          <T variant="display" testID="challenge.myCode">
            {myCode}
          </T>
        </View>
        {prog.finished ? (
          <>
            <Button
              icon="share"
              label={s.challengeShareScore}
              onPress={() => share(s.challengeFinalText(prog.score))}
              testID="challenge.shareScore"
            />
            <Button
              kind="tonal"
              label={s.challengeNew}
              onPress={start}
              testID="challenge.new"
            />
          </>
        ) : (
          <>
            <Button
              icon="share"
              label={s.challengeShareScore}
              onPress={() => share(s.challengeScoreText(prog.score, myCode))}
              testID="challenge.shareScore"
            />
            <Button
              kind="tonal"
              label={s.challengeSendInvite}
              onPress={() => share(s.challengeInviteText(myCode))}
              testID="challenge.invite"
            />
          </>
        )}
        <Button
          kind="text"
          label={s.challengeLeave}
          onPress={() => runGuarded(() => c.setChallenge(null), s.errGeneric)}
          testID="challenge.leave"
        />
      </Card>
      <T variant="small" muted style={{ textAlign: "center" }}>
        {s.challengeHow}
      </T>
    </Screen>
  );
}
