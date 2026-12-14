/**
 * D-218: the one way a money figure is drawn on the six main screens. Four fixed sizes, always
 * bold and in tabular digits. The currency sign steps back (smaller, medium weight) and sits a
 * narrow space from the number, so the number is what the eye reads; on the screen's main figure
 * the decimals step back too, as Revolut and Robinhood do. The text is the same string `money()`
 * makes (hidden amounts included), only drawn in parts, so the order of number and sign in
 * Arabic and English never changes.
 */
import { Text } from 'react-native';

import { toArabicDigits } from '../core/digits';
import { useUi } from './AppContext';
import { T, withCurrencySigns } from './components';
import { useCountUp } from './motion';
import { Fonts } from './theme';

export type AmountSize = 'hero' | 'section' | 'row' | 'small';

/** Size, line height, and how far the sign and (hero only) the decimals step back. */
export const AMOUNT: Record<AmountSize, { size: number; line: number; sign: number; dec: number }> = {
  hero: { size: 34, line: 44, sign: 0.56, dec: 0.62 },
  section: { size: 22, line: 30, sign: 0.68, dec: 1 },
  row: { size: 16, line: 24, sign: 0.82, dec: 1 },
  small: { size: 14, line: 20, sign: 0.86, dec: 1 },
};

const NBSP = ' ';
const NARROW = ' ';

/** Splits `money()`'s text into the number and the sign, whichever side the sign is on. */
export function moneyParts(text: string): { num: string; sign: string; signFirst: boolean } {
  const i = text.indexOf(NBSP);
  if (i < 0) return { num: text, sign: '', signFirst: false };
  const head = text.slice(0, i);
  const tail = text.slice(i + 1);
  // The sign is the part without digits or the hidden mark.
  const isNum = (x: string) => /[0-9•]/.test(x);
  return isNum(head) && !isNum(tail) ? { num: head, sign: tail, signFirst: false } : { num: tail, sign: head, signFirst: true };
}

export function Amount({ text, size = 'row', color, muted, testID, fit = true }: { text: string; size?: AmountSize; color?: string; muted?: boolean; testID?: string; fit?: boolean }) {
  const { arabicDigits, textScale, say, p } = useUi();
  const a = AMOUNT[size];
  const k = textScale ?? 1;
  const { num, sign, signFirst } = moneyParts(text);
  const dot = a.dec < 1 ? num.lastIndexOf('.') : -1;
  const whole = dot >= 0 ? num.slice(0, dot) : num;
  const dec = dot >= 0 ? num.slice(dot) : '';
  const digits = (x: string) => (arabicDigits ? toArabicDigits(x) : x);
  const signStyle = { fontSize: Math.round(a.size * a.sign * k), fontFamily: Fonts.medium };
  const signPart = sign ? (
    <Text key="s" style={signStyle}>
      {signFirst ? null : NARROW}
      {/* Only the size goes down: the sign glyphs keep their own bundled font. */}
      {/* The official Omani rial symbol is as tall as the digits (guideline: aligned with the text), so it ignores the step back. */}
      {withCurrencySigns(sign, 'bold', { fontSize: signStyle.fontSize }, { textSize: a.size * k, color: color ?? (muted ? p.onSurfaceMuted : p.onSurface) })}
      {signFirst ? NARROW : null}
    </Text>
  ) : null;
  const decPart = dec ? (
    <Text key="d" style={{ fontSize: Math.round(a.size * a.dec * k) }}>
      {digits(dec)}
    </Text>
  ) : null;
  return (
    <T
      variant="amount"
      testID={testID}
      accessibilityLabel={say(text)}
      color={color}
      muted={muted}
      fit={fit}
      numberOfLines={1}
      style={{ fontFamily: Fonts.bold, fontSize: a.size * k, lineHeight: a.line * k, fontVariant: ['tabular-nums'] }}
    >
      {signFirst ? [signPart, digits(whole), decPart] : [digits(whole), decPart, signPart]}
    </T>
  );
}

/** The main figure, counting up to a new value as the screen's figures do (D-216). */
export function AnimatedFigure({ minor, size = 'hero', color, testID }: { minor: number; size?: AmountSize; color?: string; testID?: string }) {
  const { money } = useUi();
  const shown = useCountUp(minor);
  return <Amount text={money(shown)} size={size} color={color} testID={testID} />;
}
