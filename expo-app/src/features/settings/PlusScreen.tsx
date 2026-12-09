import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { PLUS_PRODUCTS, type PlusProductId } from '../../domain/plus';
import { useAppState, useController, useUi } from '../../ui/AppContext';
import { Button, Card, HeroPanel, Icon, Row, runGuarded, Screen, T } from '../../ui/components';
import { IconSize, Radii, Space } from '../../ui/theme';

/**
 * Tharwati+ paywall. Deliberately plain: what Plus adds (only features that
 * exist), what stays free, the store's own prices, restore, and the renewal
 * terms in full. No countdowns, no "only today", no pre-selected trial.
 * While no store adapter is installed it says so and nothing can be bought.
 */
export default function Plus() {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const [prices, setPrices] = useState<Partial<Record<PlusProductId, string>>>({});
  const [chosen, setChosen] = useState<PlusProductId>(PLUS_PRODUCTS[0].id);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const billing = c.billing;

  useEffect(() => {
    let live = true;
    billing.prices().then((x) => live && setPrices(x), () => undefined);
    return () => {
      live = false;
    };
  }, [billing]);

  const active = st.plus;
  const act = async (op: () => Promise<boolean>, failText: string) => {
    setBusy(true);
    setMessage(null);
    await runGuarded(async () => {
      if (!(await op())) setMessage(failText);
    }, s.errGeneric);
    setBusy(false);
  };

  return (
    <Screen testID="plus">
      <HeroPanel>
        <T variant="headline" color={p.onHero}>
          {s.plusTitle}
        </T>
        <T color={p.onHeroMuted}>{s.plusPitch}</T>
      </HeroPanel>

      <Card title={s.plusGetTitle} testID="plus.features">
        {[s.plusFeatMoney, s.plusFeatLedger].map((f) => (
          <Row key={f} gap={Space.sm} style={{ alignItems: 'flex-start' }}>
            <Icon name="check" size={IconSize.md} color={p.accentText} />
            <T style={{ flex: 1 }}>{f}</T>
          </Row>
        ))}
      </Card>

      <Card title={s.plusFreeTitle} testID="plus.free">
        <T muted>{s.plusFree}</T>
      </Card>

      {active ? (
        <Card testID="plus.active">
          <T variant="subtitle" color={p.positive}>
            {s.plusActive}
          </T>
        </Card>
      ) : (
        <>
          <View style={{ gap: Space.sm }} accessibilityRole="radiogroup">
            {PLUS_PRODUCTS.map((prod) => {
              const selected = chosen === prod.id;
              return (
                <Button
                  key={prod.id}
                  kind={selected ? 'tonal' : 'outlined'}
                  label={`${prod.period === 'year' ? s.plusAnnual : s.plusMonthly} · ${prices[prod.id] ?? s.plusPriceFromStore}`}
                  onPress={() => setChosen(prod.id)}
                  testID={`plus.plan.${prod.period}`}
                  style={{ borderRadius: Radii.md }}
                />
              );
            })}
          </View>
          <Button label={s.plusBuy} disabled={!billing.available || busy} onPress={() => act(() => c.buyPlus(chosen), s.plusUnavailable)} testID="plus.buy" />
          {!billing.available && (
            <T variant="small" muted testID="plus.unavailable">
              {s.plusUnavailable}
            </T>
          )}
          <Button kind="text" label={s.plusRestore} disabled={busy} onPress={() => act(() => c.restorePlus(), s.plusRestoreNone)} testID="plus.restore" />
          {message && (
            <T variant="small" color={p.warning} testID="plus.message">
              {message}
            </T>
          )}
        </>
      )}
      <T variant="small" muted testID="plus.terms">
        {s.plusTerms}
      </T>
    </Screen>
  );
}
