import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";

import { emojiToIconCode, hasPictograph } from "../../ui/categoryEmoji";
import {
  CATEGORY_ICON_GROUPS,
  CATEGORY_ICON_LIBRARY,
  entryLabel,
  GROUP_LABELS,
  iconForCode,
  SUGGESTED_KEYS,
} from "../../ui/categoryIcons";
import { PressScale } from "../../ui/motion";

import type { Category } from "../../domain/models";
import { useAppState, useController, useUi } from "../../ui/AppContext";
import {
  ActionChip,
  Button,
  Card,
  CategoryBadge,
  confirm,
  Field,
  Icon,
  IconButton,
  Row,
  runGuarded,
  Screen,
  T,
} from "../../ui/components";
import { categoryLabel } from "../../ui/format";
import { IconSize, MIN_TAP, Radii, Space } from "../../ui/theme";

export default function Categories() {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const [editing, setEditing] = useState<Category | "new" | null>(add ? "new" : null);

  async function remove(cat: Category) {
    setEditing(null);
    const yes = await confirm({
      title: s.deleteCategoryConfirm,
      confirmLabel: s.delete,
      cancelLabel: s.cancel,
      destructive: true,
    });
    if (!yes) return;
    try {
      const archived = await c.removeCategory(cat.id);
      if (archived) Alert.alert(s.categoryArchivedNote);
    } catch {
      Alert.alert(s.errGeneric);
    }
  }

  return (
    <Screen testID="categories">
      {editing ? (
        <NameEditor
          key={editing === "new" ? "new" : editing.id}
          title={editing === "new" ? s.addCategory : s.rename}
          // Pre-fill only custom names: saving a localised built-in label would
          // freeze it in the current language.
          initial={editing === "new" ? "" : (editing.name ?? "")}
          onCancel={() => setEditing(null)}
          // D-120: delete lives inside the editor, not on every row, so one stray tap can't start it.
          onDelete={
            editing === "new"
              ? undefined
              : async () => {
                  await remove(editing);
                }
          }
          deleteTestID={
            editing === "new" ? undefined : `category.delete.${editing.id}`
          }
          // D-188/D-211: every category, built-in or custom, can change its icon.
          initialIcon={editing === "new" ? 11 : editing.iconCode}
          pickIcon
          // A built-in keeps its translated name unless the user types a new one.
          nameOptional={editing !== "new" && editing.key !== null}
          onSave={async (name, icon) => {
            const ok = await runGuarded(
              () =>
                editing === "new"
                  ? c.addCategory(name, icon)
                  : c.renameCategory(
                      editing.id,
                      name.trim() === "" && editing.key !== null ? null : name,
                      icon,
                    ),
              s.errGeneric,
            );
            if (ok) setEditing(null);
          }}
        />
      ) : (
        <Button
          icon="add"
          label={s.addCategory}
          onPress={() => setEditing("new")}
          testID="categories.add"
        />
      )}
      {st.categories.map((cat) => (
        <Row
          key={cat.id}
          style={{ borderBottomWidth: 1, borderBottomColor: p.outline }}
        >
          <CategoryBadge category={cat} />
          <View style={{ flex: 1 }}>
            <T>{categoryLabel(cat, s)}</T>
          </View>
          <IconButton
            icon="edit"
            label={`${s.rename}: ${categoryLabel(cat, s)}`}
            onPress={() => setEditing(cat)}
            testID={`category.rename.${cat.id}`}
          />
        </Row>
      ))}
      <View style={{ height: Space.lg }} />
    </Screen>
  );
}

function NameEditor({
  title,
  initial,
  initialIcon,
  pickIcon,
  nameOptional,
  onSave,
  onCancel,
  onDelete,
  deleteTestID,
}: {
  title: string;
  initial: string;
  initialIcon: number;
  pickIcon: boolean;
  nameOptional: boolean;
  onSave: (name: string, icon: number) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
  deleteTestID?: string;
}) {
  const { s, p } = useUi();
  const { locale } = useAppState();
  const [name, setName] = useState(initial);
  const [icon, setIcon] = useState(initialIcon);
  const [all, setAll] = useState(false);
  const [emoji, setEmoji] = useState("");
  const [noMatch, setNoMatch] = useState(false);
  const isNew = initial === "" && initialIcon === 11;
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const error = submitted && !nameOptional && name.trim() === "" ? s.errNameEmpty : null;
  return (
    <Card title={title}>
      <Field
        testID="category.name"
        label={s.categoryName}
        value={name}
        onChangeText={setName}
        maxLength={30}
        autoFocus
        error={error}
      />
      {pickIcon && isNew && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: Space.sm }}>
          {SUGGESTED_KEYS.map((k) => {
            const e = CATEGORY_ICON_LIBRARY.find((x) => x.key === k);
            if (!e) return null;
            return (
              <ActionChip
                key={k}
                testID={`category.suggest.${k}`}
                icon={e.key}
                label={entryLabel(e, locale)}
                onPress={() => {
                  setName(entryLabel(e, locale));
                  setIcon(e.code);
                }}
              />
            );
          })}
        </View>
      )}
      {pickIcon && (
        <View style={{ gap: Space.sm }}>
          <Row>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: Radii.sm,
                backgroundColor: p.surfaceMuted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon
                name={iconForCode(icon)}
                size={IconSize.lg}
                color={p.onSurface}
              />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="label">{s.categoryIcon}</T>
            </View>
            <Button
              kind="tonal"
              size="sm"
              label={all ? s.categoryIconHide : s.categoryIconAll}
              onPress={() => setAll((v) => !v)}
              testID="category.icons.toggle"
            />
          </Row>
          {/* D-189: an emoji from the phone's keyboard becomes the matching icon of this set. */}
          <Field
            testID="category.emoji"
            label={s.categoryEmoji}
            value={emoji}
            onChangeText={(v) => {
              if (!hasPictograph(v)) return setEmoji("");
              const code = emojiToIconCode(v);
              setNoMatch(code === null);
              if (code !== null) {
                setIcon(code);
                const hit = CATEGORY_ICON_LIBRARY.find((e) => e.code === code);
                if (hit && name.trim() === "") setName(entryLabel(hit, locale));
              }
              setEmoji("");
            }}
            placeholder="🙂"
            error={noMatch ? s.categoryEmojiNone : null}
          />
          {all &&
            CATEGORY_ICON_GROUPS.map((g) => (
              <View key={g} style={{ gap: Space.xs }}>
                <T variant="small" muted>
                  {locale === "ar" ? GROUP_LABELS[g].ar : GROUP_LABELS[g].en}
                </T>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: Space.xs,
                  }}
                >
                  {CATEGORY_ICON_LIBRARY.filter((e) => e.group === g).map(
                    (e) => {
                      const on = e.code === icon;
                      return (
                        <PressScale
                          key={e.code}
                          testID={`category.icon.${e.code}`}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: on }}
                          accessibilityLabel={entryLabel(e, locale)}
                          onPress={() => setIcon(e.code)}
                          style={{
                            width: MIN_TAP,
                            height: MIN_TAP,
                            borderRadius: Radii.sm,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: on
                              ? p.primaryContainer
                              : p.surfaceMuted,
                            borderWidth: on ? 2 : 0,
                            borderColor: p.primary,
                          }}
                        >
                          <Icon
                            name={e.key}
                            size={IconSize.lg}
                            color={on ? p.onPrimaryContainer : p.onSurface}
                          />
                        </PressScale>
                      );
                    },
                  )}
                </View>
              </View>
            ))}
        </View>
      )}
      <Row>
        <Button
          label={s.save}
          testID="category.save"
          disabled={busy}
          onPress={async () => {
            setSubmitted(true);
            if ((name.trim() === "" && !nameOptional) || busy) return;
            setBusy(true);
            await onSave(name, icon);
            setBusy(false);
          }}
        />
        <Button kind="text" label={s.cancel} onPress={onCancel} />
      </Row>
      {onDelete && (
        <Button
          kind="danger"
          size="sm"
          icon="delete"
          label={s.delete}
          onPress={onDelete}
          testID={deleteTestID}
        />
      )}
    </Card>
  );
}
