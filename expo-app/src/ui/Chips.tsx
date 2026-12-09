import { ScrollView, View } from 'react-native';

import { Chip } from './components';
import { Space } from './theme';

/**
 * One choice out of a few, as a row of chips (radio semantics for screen
 * readers). `scroll` keeps a long list on one line instead of wrapping.
 */
export function Chips<V extends string>({
  value,
  options,
  onChange,
  testID,
  scroll = false,
}: {
  value: V;
  options: readonly (readonly [V, string])[];
  onChange: (v: V) => void;
  testID: string;
  scroll?: boolean;
}) {
  const chips = options.map(([v, label]) => {
    const selected = v === value;
    return (
      <Chip key={v} testID={`${testID}.${v}`} label={label} selected={selected} onPress={() => onChange(v)} />
    );
  });
  return scroll ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" contentContainerStyle={{ gap: Space.xs }}>
      {chips}
    </ScrollView>
  ) : (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space.xs }}>
      {chips}
    </View>
  );
}
