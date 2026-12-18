import { useState } from 'react';
import { View } from 'react-native';

import { parseAmount } from '../../core/amountParser';
import { owedOnCards, savingsBalance, spendableBalance } from '../../domain/accounts';
import { daysBetween } from '../../domain/seasons';
import { owedToMe } from '../../domain/split';
import { NISAB_GOLD_GRAMS, zakat, type ZakatInput } from '../../domain/zakat';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Field, runGuarded, Screen, T } from '../../ui/components';
import { currencySymbol } from '../../ui/format';
import { Amount } from '../../ui/amount';
import { Panel } from '../../ui/premium';
import { Space } from '../../ui/theme';

type Key = Exclude<keyof ZakatInput, 'goldGramPriceMinor'>;
const KEYS: readonly Key[] = ['cashMinor', 'savingsMinor', 'goldMinor', 'investMinor', 'receivableMinor', 'dueDebtsMinor'];

/**
 * D-245 — «حاسبة الزكاة»: an estimate of zakat on money, offline. Each line starts from the user's own numbers and can be
 * changed; the gold price per gram is typed by the user (no network) and remembered with its day.
 */
export default function ZakatScreen() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const exp = st.currency.exponent;
  const toText = (minor: number) => (minor > 0 ? (minor / 10 ** exp).toFixed(exp) : '');
  const assetSum = (...kinds: string[]) => st.assets.filter((a) => kinds.includes(a.kind)).reduce((t, a) => t + a.valueMinor, 0);

  const [text, setText] = useState<Record<Key, string>>(() => ({
    cashMinor: toText(Math.max(0, spendableBalance(st.accounts)) + assetSum('cash', 'bank')),
    savingsMinor: toText(Math.max(0, savingsBalance(st.accounts))),
    goldMinor: toText(assetSum('gold')),
    investMinor: toText(assetSum('investment')),
    receivableMinor: toText(owedToMe(st.splitGroups)), // D-246: what friends owe from «القطّة»
    dueDebtsMinor: toText(owedOnCards(st.accounts)),
  }));
  const [goldText, setGoldText] = useState(st.goldPrice ? toText(st.goldPrice.priceMinor) : '');

  const minorOf = (t: string) => {
    if (!t.trim()) return 0;
    const r = parseAmount(t, st.currency, { allowZero: true });
    return r.ok ? r.minor : 0;
  };
  const input = Object.fromEntries(KEYS.map((k) => [k, minorOf(text[k])])) as Record<Key, number>;
  const goldMinor = minorOf(goldText);
  const r = zakat({ ...input, goldGramPriceMinor: goldMinor });
  const sign = currencySymbol(st.currency, st.locale, st.classicSign);
  const priceAge = st.goldPrice ? daysBetween(st.goldPrice.day, st.today) : null;

  const saveGold = () => {
    if (goldMinor > 0 && goldMinor !== st.goldPrice?.priceMinor) void runGuarded(() => c.setGoldPrice(goldMinor), s.errGeneric);
  };

  return (
    <Screen testID="zakat">
      <T variant="small" muted>
        {s.zakHint}
      </T>

      {/* The answer first: what is due, or why nothing is. */}
      <Panel testID="zakat.result">
        <T variant="small" muted>
          {s.zakDue}
        </T>
        <Amount text={money(r.zakatMinor)} size="hero" testID="zakat.amount" color={r.reachesNisab ? p.positive : undefined} />
        <T variant="small" testID="zakat.verdict">
          {r.reachesNisab === null ? s.zakNeedPrice : r.reachesNisab ? s.zakReaches(money(r.baseMinor)) : s.zakBelow(money(r.baseMinor), money(r.nisabMinor ?? 0))}
        </T>
        {r.nisabMinor !== null ? (
          <T variant="small" muted testID="zakat.nisab">
            {s.zakNisab(money(r.nisabMinor), NISAB_GOLD_GRAMS)}
          </T>
        ) : null}
      </Panel>

      <Panel testID="zakat.gold">
        <Field testID="zakat.goldPrice" label={s.zakGoldPrice} hint={priceAge === null ? s.zakGoldHint : s.zakGoldAge(priceAge)} keyboardType="decimal-pad" value={goldText} onChangeText={setGoldText} onBlur={saveGold} onSubmitEditing={saveGold} suffix={sign} ltr />
      </Panel>

      <Panel testID="zakat.inputs">
        <T variant="subtitle">{s.zakWhat}</T>
        {KEYS.map((k) => (
          <View key={k} style={{ gap: Space.xxs }}>
            <Field testID={`zakat.${k}`} label={s.zakField[k]} keyboardType="decimal-pad" value={text[k]} onChangeText={(v) => setText({ ...text, [k]: v })} suffix={sign} ltr />
          </View>
        ))}
        <T variant="small" muted>
          {s.zakPrefilled}
        </T>
      </Panel>

      <T variant="small" muted testID="zakat.note">
        {s.zakNote}
      </T>
    </Screen>
  );
}
