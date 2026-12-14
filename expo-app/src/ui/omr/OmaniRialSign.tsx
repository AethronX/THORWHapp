/**
 * The official Omani Rial symbol as a reusable component (D-230).
 *
 * Drawn from the Central Bank of Oman's own SVG (see omrPaths.ts) — never from a font, so it looks
 * the same on every device whether or not the platform knows U+20C4. Per the CBO guideline
 * (V6.0, p.14/16) the geometry and proportions are fixed (the width follows the height),
 * the symbol is never mirrored (the SVG is drawn in its own coordinate space, so RTL cannot flip it),
 * its height matches the numerals next to it and it takes the surrounding text colour.
 */
import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { OMR_SYMBOL, OmrWeight } from './omrPaths';

/** Digit height relative to the font size: the symbol is as tall as the figures beside it. */
export const OMR_HEIGHT_PER_FONT_SIZE = 0.72;

/** Width of the symbol for a given height — the official aspect ratio, never stretched. */
export const omrWidth = (height: number, weight: OmrWeight = 'medium') => (height * OMR_SYMBOL[weight].w) / OMR_SYMBOL[weight].h;

export const OmaniRialSign = memo(function OmaniRialSign({
  size,
  color,
  weight = 'medium',
  testID,
}: {
  /** The font size of the text the symbol sits in; the symbol is drawn as tall as its digits. */
  size: number;
  /** Fill colour — pass the text colour from the palette (light and dark mode alike). */
  color: string;
  weight?: OmrWeight;
  testID?: string;
}) {
  const g = OMR_SYMBOL[weight];
  const height = size * OMR_HEIGHT_PER_FONT_SIZE;
  return (
    <Svg
      testID={testID ?? 'omr-sign'}
      width={omrWidth(height, weight)}
      height={height}
      viewBox={g.viewBox}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={g.d} fill={color} />
    </Svg>
  );
});
