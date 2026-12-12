import { type ReactNode } from 'react';
import { View } from 'react-native';

import { ScreenHeader } from './components';
import { Space } from './theme';

export { FADE, Wallpaper } from './components';

/**
 * A main screen's header. D-092 gave every tab the home's deep-green band; D-217 (the fintech design
 * system) drops it: six identical green slabs read as a banking template and pushed the figures down.
 * Now: the large title in charcoal on the canvas, the date selector as a neutral pill beside it. The
 * home keeps its own green hero. `overlap` is still accepted from older call sites and has no effect.
 */
export function HeroHeader({ title, month = true, action, children }: { title: string; month?: boolean; action?: ReactNode; children?: ReactNode; overlap?: boolean }) {
  return (
    <View style={{ marginTop: -Space.sm, gap: Space.md }}>
      <ScreenHeader title={title} month={month} action={action} hijri={false} large />
      {children}
    </View>
  );
}
