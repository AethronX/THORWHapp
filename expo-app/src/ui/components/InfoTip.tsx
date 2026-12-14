import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useUi } from '../AppContext';
import { IconSize, Space } from '../theme';
import { Icon, T } from './Text';

/**
 * D-235: explanations stay out of the layout. One small «i» (a 44-pt target) opens the sentence in place;
 * screen readers get the sentence as the button's label, so nothing is lost by not printing it.
 */
export function InfoTip({ text, testID }: { text: string; testID?: string }) {
  const { p } = useUi();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ alignItems: 'flex-start', gap: Space.xs }}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={text}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        hitSlop={14}
        style={{ minWidth: 28, minHeight: 28, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="info" size={IconSize.md} color={p.onSurfaceMuted} />
      </Pressable>
      {open && (
        <T variant="small" muted testID={testID ? `${testID}.text` : undefined}>
          {text}
        </T>
      )}
    </View>
  );
}
