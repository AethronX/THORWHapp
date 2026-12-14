import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Modal, View } from 'react-native';

import { MIN_PASSWORD_LENGTH } from '../../domain/backupCrypto';
import { useUi } from '../../ui/AppContext';
import { Button, Field, Row, T } from '../../ui/components';
import { Fixed, Radii, Space } from '../../ui/theme';

type Mode = 'set' | 'enter';

/**
 * D-240 — a password dialog as a promise. `ask('set')` takes a new password
 * twice (and enforces the minimum), `ask('enter')` takes one. Resolves null on
 * cancel. The text is only held in this component's state while it is open.
 */
export function usePasswordPrompt(): { ask: (mode: Mode) => Promise<string | null>; element: ReactNode } {
  const { s, p } = useUi();
  const [mode, setMode] = useState<Mode | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const resolver = useRef<((v: string | null) => void) | null>(null);

  const ask = useCallback((m: Mode) => new Promise<string | null>((resolve) => {
    setPw('');
    setPw2('');
    setMode(m);
    resolver.current = resolve;
  }), []);

  const close = (v: string | null) => {
    setMode(null);
    setPw('');
    setPw2('');
    resolver.current?.(v);
    resolver.current = null;
  };

  const tooShort = mode === 'set' && pw.length > 0 && pw.length < MIN_PASSWORD_LENGTH;
  const mismatch = mode === 'set' && pw2.length > 0 && pw !== pw2;
  const canSubmit = mode === 'enter' ? pw.length > 0 : pw.length >= MIN_PASSWORD_LENGTH && pw === pw2;

  const element = (
    <Modal visible={mode != null} transparent animationType="fade" onRequestClose={() => close(null)}>
      <View style={{ flex: 1, justifyContent: 'center', padding: Space.lg, backgroundColor: p.dark ? Fixed.scrimDark : Fixed.scrimLight }} testID="passwordPrompt">
        <View style={{ backgroundColor: p.surface, borderRadius: Radii.lg, padding: Space.lg, gap: Space.md }}>
          <T variant="title">{mode === 'set' ? s.backupPwSetTitle : s.backupPwEnterTitle}</T>
          {mode === 'set' ? <T variant="small" muted>{s.backupPwSetBody(MIN_PASSWORD_LENGTH)}</T> : null}
          <Field label={s.backupPwLabel} value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoCorrect={false} ltr testID="passwordPrompt.pw" error={tooShort ? s.backupPwShort(MIN_PASSWORD_LENGTH) : null} />
          {mode === 'set' ? <Field label={s.backupPwConfirm} value={pw2} onChangeText={setPw2} secureTextEntry autoCapitalize="none" autoCorrect={false} ltr testID="passwordPrompt.pw2" error={mismatch ? s.backupPwMismatch : null} /> : null}
          {mode === 'set' ? <T variant="small" muted>{s.backupPwNoRecovery}</T> : null}
          <Row gap={Space.sm}>
            <Button kind="tonal" label={s.cancel} onPress={() => close(null)} testID="passwordPrompt.cancel" />
            <Button label={s.backupPwOk} onPress={() => close(pw)} disabled={!canSubmit} testID="passwordPrompt.ok" />
          </Row>
        </View>
      </View>
    </Modal>
  );
  return { ask, element };
}
