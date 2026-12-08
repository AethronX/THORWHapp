import { type ReactNode } from 'react';
import { View } from 'react-native';

import { FADE, ScreenHeader, Wallpaper } from './components';
import { Space } from './theme';

export { FADE, Wallpaper } from './components';

/**
 * D-092: the brand band on every main tab — the same deep green as home, so
 * the tabs read as one app and the first glass card sits on colour, where
 * glass actually shows. Expects to be the first child of a gutter-padded screen.
 */
export function HeroHeader({ title, month = true, action, children, overlap = true }: { title: string; month?: boolean; action?: ReactNode; children?: ReactNode; /** false when what follows is not a card (an empty state): the band then ends just below the title. */ overlap?: boolean }) {
  const tail = overlap ? FADE : Space.xl;
  return (
    <View style={{ marginHorizontal: -Space.gutter, marginTop: -Space.gutter, marginBottom: overlap ? -FADE + Space.sm : 0, paddingHorizontal: Space.gutter, paddingTop: Space.gutter, paddingBottom: tail, gap: Space.lg }}>
      <Wallpaper />
      {/* D-095: the Hijri line stays on home only; on the tabs it was one more line of small print. */}
      <ScreenHeader title={title} month={month} action={action} hijri={false} onHero />
      {children}
    </View>
  );
}
