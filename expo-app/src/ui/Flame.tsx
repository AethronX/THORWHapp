import Svg, { Path } from 'react-native-svg';

/**
 * D-202 — the day stamp is a flame, not a tick (the owner's call). Two flat tones, no gradient (D-073):
 * an ember outer flame and a gold core that ties it to the brand's gold. Warm but not neon; the ember is
 * a deep, slightly red orange so it reads as heat, and the gold core keeps it from looking like a warning.
 */
export const FLAME = {
  light: { outer: '#EE6A1F', core: '#FFC53D', container: '#FFEEDD', ring: '#F7B88C' },
  dark: { outer: '#FF7A2E', core: '#FFCB4D', container: '#3A2414', ring: '#8A4A1F' },
} as const;

const OUTER = 'M128 20s-84 50-84 126a84 84 0 0 0 168 0c0-76-84-126-84-126Z';
const CORE = 'M128 118s-42 25-42 67a42 42 0 0 0 84 0c0-42-42-67-42-67Z';

/** A flat two-tone flame. */
export function FlameGlyph({ size, outer, core }: { size: number; outer: string; core: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" accessible={false}>
      <Path d={OUTER} fill={outer} />
      <Path d={CORE} fill={core} />
    </Svg>
  );
}
