import { router, useLocalSearchParams } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useEffect, useState } from "react";

import { parseAmount } from "../../core/amountParser";
import {
  ACCOUNT_KINDS,
  type AccountKind,
  canAddAccount,
  netBalance,
} from "../../domain/accounts";
import { limitReached } from "../../domain/entitlements";
import { Amount } from "../../ui/amount";
import { useAppState, useController, useUi } from "../../ui/AppContext";
import {
  Button,
  Card,
  Chip,
  confirm,
  EmptyState,
  Field,
  Icon,
  Row,
  runGuarded,
  Screen,
  T,
} from "../../ui/components";
import { HeroHeader } from "../../ui/heroBand";
import {
  amountErrorText,
  currencySymbol,
  formatDayShort,
} from "../../ui/format";
import {
  Panel,
  SectionLabel,
  RowBadge,
  Ticker,
  toneColors,
  WatchRow,
} from "../../ui/premium";
import type { IconName } from "../../ui/icons";
import { IconSize, Space } from "../../ui/theme";

const KIND_ICONS: Record<AccountKind, IconName> = {
  cash: "coins",
  bank: "ciBank",
  savings: "savings",
  card: "ciCardholder",
  other: "wallet",
};

/** D-177: where the money sits, and moving it between places (a transfer is neither income nor spending). */
export default function Accounts() {
  const st = useAppState();
  const c = useController();
  const { s, p, money } = useUi();
  const total = netBalance(st.accounts);
  const owned = st.accounts.filter((a) => a.balanceMinor >= 0);
  const owed = st.accounts.filter((a) => a.balanceMinor < 0);
  const assets = owned.reduce((x, a) => x + a.balanceMinor, 0);
  const liabilities = -owed.reduce((x, a) => x + a.balanceMinor, 0);
  const groups = [
    { key: "own", title: s.assetsTitle, items: owned },
    { key: "owe", title: s.debtsTitle, items: owed },
  ].filter((g) => g.items.length > 0);
  const bad = toneColors(p.dark, "bad", p.onSurfaceMuted).ink;
  const params = useLocalSearchParams<{ add?: string }>();
  const [mode, setMode] = useState<"none" | "add" | "move">(
    params.add ? "add" : "none",
  );
  // D-186: the + on this tab (or its menu) opens the new-account form.
  const [seenAdd, setSeenAdd] = useState<string | undefined>(params.add);
  if (params.add !== seenAdd) {
    setSeenAdd(params.add);
    if (params.add) setMode("add");
  }
  useEffect(() => {
    if (params.add) router.setParams({ add: undefined });
  }, [params.add]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AccountKind>("bank");
  const [amount, setAmount] = useState("");
  const [fromId, setFromId] = useState<number | null>(null);
  const [toId, setToId] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  // D-217: hide and delete wait behind one «تعديل», so the list reads as a list of balances.
  const [managing, setManaging] = useState(false);
  const parsed = parseAmount(amount, st.currency);
  const blankOk = amount.trim() === "";
  const error =
    submitted && !parsed.ok && !(mode === "add" && blankOk)
      ? amountErrorText(parsed.error, st.currency, s)
      : null;
  const kindLabel = (k: AccountKind) =>
    (s as unknown as Record<string, string>)[`accKind_${k}`];
  const nameOf = (id: number) =>
    st.accounts.find((a) => a.id === id)?.name ?? "";
  const from = fromId ?? st.accounts[0]?.id ?? null;
  const to = toId ?? st.accounts.find((a) => a.id !== from)?.id ?? null;

  const close = () => {
    setMode("none");
    setName("");
    setAmount("");
    setSubmitted(false);
  };

  async function saveAccount() {
    setSubmitted(true);
    if (!name.trim() || (!blankOk && !parsed.ok)) return;
    // For a card the number typed is what is owed, so it is stored as a negative balance.
    const typed = blankOk || !parsed.ok ? 0 : parsed.minor;
    if (
      await runGuarded(
        () =>
          c.addAccount({
            name,
            kind,
            openingMinor: kind === "card" ? -typed : typed,
          }),
        s.errGeneric,
      )
    )
      close();
  }

  async function saveTransfer() {
    setSubmitted(true);
    if (!parsed.ok || from == null || to == null || from === to) return;
    if (
      await runGuarded(
        () =>
          c.addTransfer({ fromId: from, toId: to, amountMinor: parsed.minor }),
        s.errGeneric,
      )
    )
      close();
  }

  async function hide(id: number) {
    if (
      await confirm({
        title: s.accHideConfirm,
        confirmLabel: s.accHide,
        cancelLabel: s.cancel,
        destructive: true,
      })
    )
      await runGuarded(() => c.archiveAccount(id), s.errGeneric);
  }

  const amountField = (label: string) => (
    <Field
      testID="accounts.amount"
      label={label}
      keyboardType="decimal-pad"
      value={amount}
      onChangeText={setAmount}
      suffix={currencySymbol(st.currency, st.locale, st.classicSign)}
      error={error}
      ltr
    />
  );
  const picker = (
    label: string,
    value: number | null,
    set: (id: number) => void,
    tid: string,
  ) => (
    <>
      <T variant="label">{label}</T>
      <Row style={{ flexWrap: "wrap" }} gap={Space.xs}>
        {st.accounts.map((a) => (
          <Chip
            key={a.id}
            testID={`${tid}.${a.id}`}
            label={a.name}
            selected={value === a.id}
            onPress={() => set(a.id)}
          />
        ))}
      </Row>
    </>
  );

  return (
    <Screen testID="accounts">
      <HeroHeader
        title={s.accTitle}
        month={false}
        overlap={st.accounts.length > 0}
      />
      {/* D-216: the total first, big, as a trading app opens on the portfolio's value. */}
      {st.accounts.length > 0 && (
        <Panel kind="hero" testID={st.accounts.length > 1 ? "accounts.total" : undefined}>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <Ticker
                caption={s.accTotal}
                minor={total}
                icon="wallet"
                tone={total < 0 ? "bad" : "good"}
                color={total < 0 ? bad : undefined}
              />
            </View>
            {/* D-218: one eye for every balance in the app (the same switch as in Profile). */}
            <Pressable
              testID="accounts.hideAmounts"
              accessibilityRole="button"
              accessibilityLabel={st.hideAmounts ? s.showAmounts : s.hideAmounts}
              onPress={() => runGuarded(() => c.setHideAmounts(!st.hideAmounts), s.errGeneric)}
              hitSlop={8}
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Icon name={st.hideAmounts ? "eyeOff" : "eye"} size={IconSize.xl} weight="regular" color={p.onSurfaceMuted} />
            </Pressable>
          </Row>
          {/* D-218: what you own and what you owe, with the share of each — only when there is debt. */}
          {st.accounts.length > 1 && liabilities > 0 && (
            <>
              <View style={{ flexDirection: "row", height: 6, borderRadius: 3, overflow: "hidden", gap: 2 }}>
                <View style={{ flex: Math.max(assets, 1), backgroundColor: p.progress }} />
                <View style={{ flex: Math.max(liabilities, 1), backgroundColor: p.dangerBar }} />
              </View>
              <Row style={{ alignItems: "stretch", borderTopWidth: StyleSheet.hairlineWidth, borderColor: p.outline, paddingTop: Space.md }}>
                <View testID="accounts.assets" style={{ flex: 1, gap: 2, alignItems: "center" }}>
                  <T variant="small" muted>{s.assetsTitle}</T>
                  <Amount text={money(assets)} size="small" />
                </View>
                <View testID="accounts.liabilities" style={{ flex: 1, gap: 2, alignItems: "center", borderStartWidth: StyleSheet.hairlineWidth, borderColor: p.outline }}>
                  <T variant="small" muted>{s.debtsTitle}</T>
                  <Amount text={money(liabilities)} size="small" color={bad} />
                </View>
              </Row>
            </>
          )}
        </Panel>
      )}
      {st.accounts.length === 0 && (
        <T variant="small" muted>
          {s.accHint}
        </T>
      )}
      {st.accounts.length === 0 && mode === "none" && (
        <EmptyState icon="wallet" title={s.accEmpty} />
      )}
      {/* D-217/218: groups of accounts under the total. */}
      {groups.map((g, gi) => (
        <View key={g.key} style={{ gap: Space.sm }}>
          <SectionLabel
            title={g.title}
            action={
              gi === 0 && (st.accounts.length > 1 || st.transfers.length > 0)
                ? managing
                  ? s.accDone
                  : s.edit
                : undefined
            }
            onAction={() => setManaging((v) => !v)}
            actionID="accounts.manage"
          />
          <Panel kind="list">
            {g.items.map((a, i) => (
              <WatchRow
                key={a.id}
                testID={`accounts.item.${a.id}`}
                divider={i > 0}
                badge={
                  <RowBadge
                    icon={KIND_ICONS[a.kind]}
                    tone={a.balanceMinor < 0 ? "bad" : "neutral"}
                  />
                }
                title={a.name}
                sub={
                  <Row gap={Space.sm}>
                    <T variant="small" muted>
                      {kindLabel(a.kind)}
                    </T>
                    {managing && st.accounts.length > 1 && (
                      <Button
                        kind="text"
                        size="sm"
                        label={s.accHide}
                        onPress={() => hide(a.id)}
                        testID={`accounts.hide.${a.id}`}
                      />
                    )}
                  </Row>
                }
                value={money(a.balanceMinor)}
                valueColor={a.balanceMinor < 0 ? bad : undefined}
              />
            ))}
          </Panel>
        </View>
      ))}
      {st.accounts.length > 0 && (
        <T variant="small" muted>
          {s.accHint}
        </T>
      )}
      {st.transfers.length > 0 && <SectionLabel title={s.accRecent} />}
      {st.transfers.length > 0 && (
        <Panel kind="list" testID="accounts.transfers">
          {st.transfers.slice(0, 8).map((t, i) => (
            <WatchRow
              key={t.id}
              divider={i > 0}
              badge={<RowBadge icon="repeat" />}
              title={s.accMoved(nameOf(t.fromId), nameOf(t.toId))}
              sub={formatDayShort(t.day, st.locale)}
              value={money(t.amountMinor)}
              under={
                managing ? (
                  <Button
                    kind="text"
                    size="sm"
                    label={s.delete}
                    onPress={() =>
                      runGuarded(() => c.deleteTransfer(t.id), s.errGeneric)
                    }
                    testID={`accounts.transfer.delete.${t.id}`}
                  />
                ) : undefined
              }
            />
          ))}
        </Panel>
      )}
      {mode === "add" && (
        <Card title={s.accAdd} testID="accounts.form">
          <Field
            testID="accounts.name"
            label={s.accName}
            value={name}
            onChangeText={setName}
            maxLength={30}
            autoFocus
          />
          <T variant="label">{s.accType}</T>
          <Row style={{ flexWrap: "wrap" }} gap={Space.xs}>
            {ACCOUNT_KINDS.map((k) => (
              <Chip
                key={k}
                testID={`accounts.kind.${k}`}
                label={kindLabel(k)}
                selected={kind === k}
                onPress={() => setKind(k)}
              />
            ))}
          </Row>
          {amountField(kind === "card" ? s.accOpeningCard : s.accOpening)}
          <Row style={{ flexWrap: "wrap" }}>
            <Button
              label={s.save}
              onPress={saveAccount}
              testID="accounts.save"
            />
            <Button
              kind="text"
              label={s.cancel}
              onPress={close}
              testID="accounts.cancel"
            />
          </Row>
        </Card>
      )}
      {mode === "move" && (
        <Card title={s.accTransfer} testID="accounts.moveForm">
          {picker(s.accFrom, from, setFromId, "accounts.from")}
          {picker(s.accTo, to, setToId, "accounts.to")}
          {amountField(s.amount)}
          <T variant="small" muted>
            {s.accTransferNote}
          </T>
          <Row style={{ flexWrap: "wrap" }}>
            <Button
              label={s.save}
              onPress={saveTransfer}
              testID="accounts.moveSave"
            />
            <Button
              kind="text"
              label={s.cancel}
              onPress={close}
              testID="accounts.cancel"
            />
          </Row>
        </Card>
      )}
      {mode === "none" && (
        <Row style={{ flexWrap: "wrap" }}>
          {canAddAccount(st.accounts.length) && (
            <Button
              label={s.accAdd}
              icon="add"
              onPress={() =>
                limitReached("accounts", st.accounts.length, st.plus)
                  ? router.push("/plus")
                  : setMode("add")
              }
              testID="accounts.add"
            />
          )}
          {st.accounts.length > 1 && (
            <Button
              kind="tonal"
              label={s.accTransfer}
              onPress={() => setMode("move")}
              testID="accounts.move"
            />
          )}
        </Row>
      )}
    </Screen>
  );
}
