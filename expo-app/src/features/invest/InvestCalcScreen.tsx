import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { minorToEditable, parseAmount } from '../../core/amountParser';
import { costOfWaiting, feeImpact, lossAndRecovery, purchasingPower } from '../../domain/investing';
import { Chips } from '../../ui/Chips';
import { isViewingCurrentMonth, safeToSpend } from '../../state/selectors';
import { useAppState, useUi } from '../../ui/AppContext';
import { Button, Card, CurrentMonthOnly, Field, Icon, Row, Screen, T } from '../../ui/components';
import { currencySymbol, formatPercent } from '../../ui/format';
import { IconSize, Radii, Space } from '../../ui/theme';

/**
 * Investing calculators (D-123), split out of the Invest page so that page
 * reads as readiness, ledger and learning. Every rate starts empty and every
 * result is arithmetic on the user's own assumptions, never a forecast (D-050).
 */
export default function InvestCalc() {
  const st = useAppState();
  const { s, p } = useUi();
  if (!isViewingCurrentMonth(st))
    return (
      <Screen testID="investCalc">
        <CurrentMonthOnly />
      </Screen>
    );
  return (
    <Screen testID="investCalc">
      <Card testID="investCalc.notice">
        <Row gap={Space.sm} style={{ alignItems: 'flex-start' }}>
          <Icon name="info" size={IconSize.md} color={p.textSubtle} />
          <View style={{ flex: 1 }}>
            <T variant="small" muted testID="investCalc.disclaimer">
              {s.investDisclaimer}
            </T>
          </View>
        </Row>
      </Card>
      <CostOfWaiting />
      <Calculators />
    </Screen>
  );
}

function CostOfWaiting() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const planned = safeToSpend(st)?.plannedSavingMinor ?? 0;
  const [monthly, setMonthly] = useState(planned > 0 ? minorToEditable(planned, st.currency) : '');
  // Deliberately empty: a pre-filled rate would read as a number we expect (D-050).
  const [rate, setRate] = useState('');
  const [years, setYears] = useState('20');
  const [delay, setDelay] = useState('5');
  const num = (t: string) => {
    const v = Number(t.trim().replace(',', '.'));
    return t.trim() === '' || !Number.isFinite(v) ? null : v;
  };
  const m = parseAmount(monthly, st.currency);
  const r = num(rate);
  const y = num(years);
  const d = num(delay);
  const valid = m.ok && r != null && r >= 0 && r <= 100 && y != null && Number.isInteger(y) && y >= 1 && y <= 50 && d != null && Number.isInteger(d) && d >= 1 && d < y;
  const res = valid ? costOfWaiting({ monthlyMinor: m.minor, annualRatePercent: r!, years: y!, delayYears: d! }) : null;
  const sym = currencySymbol(st.currency, st.locale, st.classicSign);

  return (
    <Card title={s.waitTitle} testID="invest.wait">
      <Field testID="wait.monthly" label={s.waitMonthly} keyboardType="decimal-pad" value={monthly} onChangeText={setMonthly} suffix={sym} ltr />
      <Field testID="wait.rate" label={s.waitRate} keyboardType="decimal-pad" value={rate} onChangeText={setRate} ltr />
      <Row gap={Space.sm} style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Field testID="wait.years" label={s.waitYears} keyboardType="number-pad" value={years} onChangeText={setYears} ltr />
        </View>
        <View style={{ flex: 1 }}>
          <Field testID="wait.delay" label={s.waitDelay} keyboardType="number-pad" value={delay} onChangeText={setDelay} ltr />
        </View>
      </Row>
      {res ? (
        <View style={{ backgroundColor: p.surfaceMuted, borderRadius: Radii.md, padding: Space.md, gap: Space.xs }}>
          <T variant="small" testID="wait.now">
            {s.waitNow(money(res.nowMinor), money(res.nowContributedMinor))}
          </T>
          <T variant="small" testID="wait.later">
            {s.waitLater(s.yearsCount(d!), money(res.laterMinor), money(res.laterContributedMinor))}
          </T>
          <T variant="label" color={p.primary} testID="wait.diff">
            {s.waitDiff(money(res.differenceMinor))}
          </T>
        </View>
      ) : (
        <T variant="small" muted testID="wait.invalid">
          {s.waitInvalid}
        </T>
      )}
      <T variant="small" muted>
        {s.waitNote}
      </T>
      <Button kind="text" icon="plan" label={s.openCalculator} onPress={() => router.push('/plan')} testID="wait.calculator" style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}

/** Six ideas everyone should meet before a first investment (D-060). */
/**
 * Three learning calculators (D-060). Every input is the user's own, the
 * fields start EMPTY (a pre-filled rate reads as our expectation — D-050),
 * and the result is phrased as arithmetic, never as what will happen.
 */
function Calculators() {
  const st = useAppState();
  const { s, p, money } = useUi();
  const [kind, setKind] = useState<'fees' | 'inflation' | 'loss'>('fees');
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const [fee, setFee] = useState('');
  const [years, setYears] = useState('');
  const num = (t: string, lo: number, hi: number) => {
    const v = Number(t.trim().replace(',', '.'));
    return t.trim() === '' || !Number.isFinite(v) || v < lo || v > hi ? null : v;
  };
  const a = parseAmount(amount, st.currency);
  const y = num(years, 1, 50);
  let result: string | null = null;
  if (kind === 'fees') {
    const r = num(rate, 0, 50);
    const f = num(fee, 0, 50);
    if (a.ok && r != null && f != null && y != null) {
      const x = feeImpact({ initialMinor: 0, monthlyMinor: a.minor, annualRatePercent: r, feePercent: f, years: y });
      result = s.lcFeeResult(money(x.withoutFeeMinor), money(x.withFeeMinor), money(x.feeCostMinor));
    }
  } else if (kind === 'inflation') {
    const i = num(rate, 0, 50);
    if (a.ok && i != null && y != null) {
      const x = purchasingPower({ amountMinor: a.minor, inflationPercent: i, years: y });
      result = s.lcInflationResult(money(x.todayMinor), money(x.erodedMinor));
    }
  } else {
    const d = num(rate, 0, 100);
    if (a.ok && d != null) {
      const x = lossAndRecovery({ amountMinor: a.minor, dropPercent: d });
      result = s.lcLossResult(money(x.afterMinor), money(x.lostMinor), x.recoveryPercent == null ? null : formatPercent(x.recoveryPercent / 100));
    }
  }
  const sym = currencySymbol(st.currency, st.locale, st.classicSign);
  return (
    <Card title={s.lcTitle} testID="invest.calc">
      <Chips testID="calc.kind" value={kind} onChange={setKind} options={(['fees', 'inflation', 'loss'] as const).map((k) => [k, s.lcKind[k]] as const)} />
      <Field testID="calc.amount" label={kind === 'fees' ? s.lcMonthly : s.lcAmount} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} suffix={sym} ltr />
      <Row gap={Space.sm} style={{ alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Field testID="calc.rate" label={kind === 'fees' ? s.lcReturn : kind === 'inflation' ? s.lcInflation : s.lcDrop} keyboardType="decimal-pad" value={rate} onChangeText={setRate} ltr />
        </View>
        {kind !== 'loss' && (
          <View style={{ flex: 1 }}>
            <Field testID="calc.years" label={s.lcYears} keyboardType="number-pad" value={years} onChangeText={setYears} ltr />
          </View>
        )}
      </Row>
      {kind === 'fees' && <Field testID="calc.fee" label={s.lcFee} keyboardType="decimal-pad" value={fee} onChangeText={setFee} ltr />}
      {result ? (
        <View style={{ backgroundColor: p.surfaceMuted, borderRadius: Radii.md, padding: Space.md }}>
          <T variant="small" testID="calc.result">
            {result}
          </T>
        </View>
      ) : (
        <T variant="small" muted testID="calc.invalid">
          {s.lcInvalid}
        </T>
      )}
    </Card>
  );
}

