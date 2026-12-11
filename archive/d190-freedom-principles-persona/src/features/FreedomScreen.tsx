import { router } from 'expo-router';
import { Pressable, Share, View } from 'react-native';

import { daysFor, FREEDOM_LEVELS, type FreedomLevelKey } from '../../domain/freedom';
import { freedom, isViewingCurrentMonth, moneyMachine } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, CurrentMonthOnly, HeroPanel, Icon, ProgressBar, Row, Screen, SectionHeader, T } from '../../ui/components';
import { haptic } from '../../ui/feedback';
import { formatPercent } from '../../ui/format';
import { IconSize, MIN_TAP, Radii, Space } from '../../ui/theme';

/**
 * «أيام حريتك» (D-074): how long the user's quick-access savings would carry
 * their essential costs, the ladder from one week to one year, the summit of
 * financial freedom, and the three levers that move the number. Every figure
 * comes from `domain/freedom.ts` and the user's own records; sharing sends the
 * stage and the days only, never an amount.
 */
export default function Freedom() {
  const st = useAppState();
  const { s, p, money, say } = useUi();
  if (!isViewingCurrentMonth(st)) return <Screen testID="freedom">{<CurrentMonthOnly />}</Screen>;

  const f = freedom(st);
  const r = f.runway;
  const reached = r.status === 'ok' ? r.reached : null;

  function share() {
    if (r.status !== 'ok' || !reached) return;
    haptic.tap();
    Share.share({ message: s.freedomShareText(s.freedomLevel[reached], s.freedomDays(r.days)) }).catch(() => {});
  }

  const leaks = moneyMachine(st);
  const leakDays = leaks && leaks.annualMinor > 0 ? daysFor(leaks.annualMinor, r) : null;

  return (
    <Screen testID="freedom">
      <HeroPanel testID="freedom.hero">
        <T variant="label" color={p.heroAccent}>
          {s.freedomTitle}
        </T>
        {r.status === 'ok' ? (
          <>
            <T variant="display" color={p.onHero} testID="freedom.days">
              {s.freedomDays(r.days)}
            </T>
            {r.days >= 365 && (
              <T variant="label" color={p.onHero} testID="freedom.years">
                {s.freedomAboutYears(r.days >= 3650 ? String(Math.round(r.days / 365)) : (r.days / 365).toFixed(1))}
              </T>
            )}
            <T color={p.onHero}>{r.days > 0 ? s.freedomLead(s.freedomDays(r.days)) : s.freedomZero}</T>
            {reached && (
              <Row gap={Space.xs} testID="freedom.reached">
                <Icon name="trophy" size={IconSize.md} color={p.heroAccent} />
                <T variant="subtitle" color={p.heroAccent}>
                  {s.freedomLevel[reached]}
                </T>
              </Row>
            )}
          </>
        ) : (
          <T color={p.onHero} testID="freedom.needsData">
            {s.freedomNeedsData}
          </T>
        )}
      </HeroPanel>

      {reached && r.status === 'ok' && (
        <View style={{ gap: Space.xs }}>
          <Button kind="tonal" icon="share" label={s.freedomShare} onPress={share} testID="freedom.share" />
          <T variant="small" muted style={{ textAlign: 'center' }}>
            {s.freedomShareNote}
          </T>
        </View>
      )}

      {r.status === 'ok' && (
        <View style={{ gap: Space.md }}>
          <SectionHeader title={s.freedomLadder} />
          <Card testID="freedom.ladder">
            {/* D-120: once every step is reached, five «وصلت» rows say less than one line. */}
            {r.next &&
              FREEDOM_LEVELS.map((l) => <Rung key={l.key} level={l.key} done={r.months >= l.months} next={r.next?.key === l.key} />)}
            {!r.next && (
              <T variant="small" color={p.positive} testID="freedom.allReached">
                {s.freedomAllReached}
              </T>
            )}
            {f.pace && r.next && (
              <T variant="small" muted testID="freedom.pace">
                {f.pace.source === 'actual' ? s.freedomPaceActual(money(f.pace.monthlyMinor)) : s.freedomPacePlan(money(f.pace.monthlyMinor))}
              </T>
            )}
            {st.profile?.incomeType === 'irregular' && (
              <T variant="small" color={p.accentText} testID="freedom.irregular">
                {s.freedomIrregular}
              </T>
            )}
          </Card>
        </View>
      )}

      {r.status === 'ok' && (
        <View style={{ gap: Space.md }}>
          <SectionHeader title={s.freedomLevers} />
          <Card testID="freedom.levers">
            <Lever icon="savings" text={s.freedomLeverSave(money(r.dailyEssentialMinor))} testID="freedom.lever.save" onPress={() => router.push('/goals')} />
            {leakDays != null && leakDays > 0 && leaks && (
              <Lever icon="handCoins" text={s.freedomLeverLeaks(money(leaks.annualMinor), s.freedomDays(leakDays))} testID="freedom.lever.leaks" onPress={() => router.push('/money')} />
            )}
            <Lever icon="hourglass" text={s.freedomLeverEssential} testID="freedom.lever.essential" onPress={() => router.push('/budgets')} />
          </Card>
        </View>
      )}

      <View style={{ gap: Space.md }}>
        <SectionHeader title={s.freedomSummit} />
        <Card testID="freedom.summit">
          {f.summit.status === 'ok' ? (
            <View
              accessible
              accessibilityLabel={say(`${s.freedomSummitLead(money(f.summit.targetMinor))}${s.listSep}${s.freedomSummitHave(money(f.summit.workingMinor), formatPercent(f.summit.share))}`)}
              style={{ gap: Space.sm }}
            >
              <T>{s.freedomSummitLead(money(f.summit.targetMinor))}</T>
              <ProgressBar value={f.summit.share} tone="primary" testID="freedom.summit.bar" />
              <T variant="small" muted testID="freedom.summit.have">
                {s.freedomSummitHave(money(f.summit.workingMinor), formatPercent(f.summit.share))}
              </T>
            </View>
          ) : (
            <T muted testID="freedom.summit.needsData">
              {s.freedomSummitNeedsData}
            </T>
          )}
          <T variant="small" color={p.textSubtle}>
            {s.freedomSummitRule}
          </T>
          <Button kind="outlined" icon="chartUp" label={s.freedomLearn} onPress={() => router.push('/invest')} testID="freedom.learn" />
        </Card>
      </View>

    </Screen>
  );

  /** One step of the ladder: reached, the next one (with what is missing and when), or still ahead. */
  function Rung({ level, done, next }: { level: FreedomLevelKey; done: boolean; next: boolean }) {
    const name = s.freedomLevel[level];
    const span = s.freedomSpan[level];
    const gap = next && r.status === 'ok' && r.next ? r.next.gapMinor : null;
    const eta = next && f.monthsToNext != null ? s.freedomEta(s.monthsCount(f.monthsToNext)) : null;
    const state = done ? s.freedomReached : gap != null ? s.freedomGap(money(gap)) : null;
    const tint = done ? p.positive : next ? p.primary : p.textSubtle;
    return (
      <View accessible accessibilityLabel={say([name, span, state, eta].filter(Boolean).join(s.listSep))} testID={`freedom.rung.${level}`} style={{ gap: Space.xs }}>
        <Row gap={Space.md}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: Radii.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: done ? p.positiveContainer : next ? p.primaryContainer : 'transparent',
              borderWidth: done || next ? 0 : 1,
              borderColor: p.outline,
            }}
          >
            <Icon name={done ? 'check' : next ? 'flag' : 'freedom'} size={IconSize.sm} color={tint} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant={next ? 'subtitle' : 'body'} color={done || next ? undefined : p.onSurfaceMuted}>
              {name}
            </T>
            <T variant="small" muted>
              {span}
            </T>
          </View>
          {state && (
            <T variant="small" color={done ? p.positive : p.onSurface} testID={`freedom.rung.${level}.state`}>
              {state}
            </T>
          )}
        </Row>
        {next && r.status === 'ok' && <ProgressBar value={r.months / FREEDOM_LEVELS.find((l) => l.key === level)!.months} />}
        {eta && (
          <T variant="small" muted testID="freedom.eta">
            {eta}
          </T>
        )}
      </View>
    );
  }

  /** A way to move the number, with one tap to the screen where it is done. */
  function Lever({ icon, text, onPress, testID }: { icon: 'savings' | 'handCoins' | 'hourglass'; text: string; onPress: () => void; testID: string }) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={say(text)}
        onPress={() => {
          haptic.tap();
          onPress();
        }}
        style={({ pressed }) => ({ minHeight: MIN_TAP, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
      >
        <Row gap={Space.md}>
          <Icon name={icon} size={IconSize.lg} color={p.primary} />
          <T style={{ flex: 1 }}>{text}</T>
          <Icon name="forward" weight="regular" size={IconSize.sm} color={p.onSurfaceMuted} />
        </Row>
      </Pressable>
    );
  }
}
