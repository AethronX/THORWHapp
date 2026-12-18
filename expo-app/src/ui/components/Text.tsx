/** Text, icons and the digit and currency-sign handling every label goes through. */
import { ReactNode } from 'react';
import { Platform, StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { toArabicDigits } from '../../core/digits';
import { useUi } from '../AppContext';
import { CURRENCY_SIGN_FONTS, OMR_SIGN } from '../format';
import { IconName, PhIcon } from '../icons';
import { OmaniRialSign } from '../omr/OmaniRialSign';
import { IconSize, Type, TypeVariant } from '../theme';

// -- text ---------------------------------------------------------------------

export type Variant = TypeVariant;

/**
 * Text that follows the UI direction (right-aligned in Arabic) regardless of
 * the device language, so the layout is correct in Expo Go too.
 */
export function T({
  children,
  variant = 'body',
  color,
  muted,
  center,
  style,
  testID,
  numberOfLines,
  fit,
  accessibilityLabel,
}: {
  children: ReactNode;
  /** What a screen reader says instead of the drawn text (D-218: an amount drawn in parts). */
  accessibilityLabel?: string;
  variant?: Variant;
  color?: string;
  muted?: boolean;
  center?: boolean;
  style?: StyleProp<TextStyle>;
  testID?: string;
  numberOfLines?: number;
  /** One line that shrinks to fit (native). The web cannot shrink text, so there it wraps instead of cutting a figure off. */
  fit?: boolean;
}) {
  const { p, rtl, arabicDigits, say, textScale } = useUi();
  const k = textScale ?? 1;
  const base = Type[variant];
  // Screen readers don't know the new currency characters yet: speak their names.
  const spoken = typeof children === 'string' && SIGN_RE.test(children) ? say(children) : undefined;
  const textStyle = [
    k === 1 ? base : { ...base, fontSize: base.fontSize * k, lineHeight: base.lineHeight * k },
    {
      color: color ?? (muted ? p.onSurfaceMuted : p.onSurface),
      textAlign: center ? 'center' : rtl ? 'right' : 'left',
      writingDirection: rtl ? 'rtl' : 'ltr',
    },
    style,
  ] as StyleProp<TextStyle>;
  const flat = StyleSheet.flatten(textStyle);
  return (
    <Text
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? spoken}
      numberOfLines={fit && Platform.OS !== 'web' ? 1 : numberOfLines}
      adjustsFontSizeToFit={fit}
      minimumFontScale={fit ? 0.5 : undefined}
      maxFontSizeMultiplier={2}
      style={textStyle}
    >
      {withCurrencySigns(
        arabicDigits ? withArabicDigits(children) : children,
        variant === 'body' || variant === 'small' || variant === 'hero' ? 'regular' : 'bold',
        // D-102: next to light hero figures a full-size font sign outweighs the number; it steps back to 70 %.
        variant === 'hero' ? { fontSize: Math.round((StyleSheet.flatten([Type.hero, style])?.fontSize ?? 34) * HERO_SIGN_SCALE) } : undefined,
        // The official Omani rial symbol is drawn as tall as the digits and in the text colour (D-230).
        { textSize: flat?.fontSize ?? base.fontSize * k, color: typeof flat?.color === 'string' ? flat.color : p.onSurface },
      )}
    </Text>
  );
}

/**
 * Draw the new currency signs. SAR / AED use their small bundled fonts (system fonts don't have the
 * characters yet); the Omani rial symbol (U+20C4) is the official CBO SVG, drawn by `OmaniRialSign`
 * as tall as the surrounding digits — never from a font (D-230).
 */
const SIGN_RE = new RegExp(`([${Object.keys(CURRENCY_SIGN_FONTS).join('')}${OMR_SIGN}])`);
export const HERO_SIGN_SCALE = 0.7;
const NOWRAP: TextStyle = Platform.OS === 'web' ? ({ whiteSpace: 'nowrap' } as TextStyle) : {};
/** A figure and the Omani rial symbol next to it, joined by a no-break space (either order). */
const AMOUNT_RE = new RegExp(`([^\\s\\u00A0]*\\u00A0${OMR_SIGN}[\\u200E]?|${OMR_SIGN}\\u00A0[^\\s\\u00A0]*)`);

function drawSigns(c: string, weight: 'regular' | 'bold', size?: TextStyle, svg?: { textSize: number; color: string }): ReactNode[] {
  return c.split(SIGN_RE).map((part, i) => {
    if (part === OMR_SIGN) {
      return svg ? <OmaniRialSign key={i} size={svg.textSize} color={svg.color} weight={weight === 'bold' ? 'bold' : 'medium'} /> : part;
    }
    return CURRENCY_SIGN_FONTS[part] ? (
      <Text key={i} style={{ fontFamily: CURRENCY_SIGN_FONTS[part][weight], ...size }}>
        {part}
      </Text>
    ) : (
      part
    );
  });
}

export function withCurrencySigns(
  c: ReactNode,
  weight: 'regular' | 'bold',
  size?: TextStyle,
  /** `textSize`: font size of the text the sign sits in; `color`: its colour — both for the SVG symbol. */
  svg?: { textSize: number; color: string },
): ReactNode {
  if (typeof c === 'string') {
    if (!SIGN_RE.test(c)) return c;
    // «12.500 ⃄» / «⃄ 12.500»: figure and sign stay on one line (the drawn symbol is not a character the
    // line breaker can glue). On the web that is a nowrap span; native keeps them together with the no-break space.
    return c.split(AMOUNT_RE).map((chunk, i) =>
      AMOUNT_RE.test(chunk) && chunk.includes(OMR_SIGN) ? (
        <Text key={i} style={NOWRAP}>
          {drawSigns(chunk, weight, size, svg)}
        </Text>
      ) : (
        drawSigns(chunk, weight, size, svg)
      ),
    );
  }
  if (Array.isArray(c)) return c.map((x) => withCurrencySigns(x, weight, size, svg));
  return c;
}

function withArabicDigits(c: ReactNode): ReactNode {
  if (typeof c === 'string') return toArabicDigits(c);
  if (typeof c === 'number') return toArabicDigits(String(c));
  if (Array.isArray(c)) return c.map(withArabicDigits);
  return c;
}

/** App icon (Phosphor duotone by default); mirrors directional icons in RTL. */
export function Icon({ name, size = IconSize.xl, color, weight, state }: { name: IconName; size?: number; color?: string; weight?: 'duotone' | 'regular' | 'solid'; state?: 'default' | 'disabled' }) {
  const { p, rtl } = useUi();
  return <PhIcon name={name} size={size} color={color ?? p.onSurface} weight={weight} state={state} rtl={rtl} />;
}

// -- layout -------------------------------------------------------------------
