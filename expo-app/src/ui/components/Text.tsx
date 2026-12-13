/** Text, icons and the digit and currency-sign handling every label goes through. */
import { ReactNode } from 'react';
import { Platform, StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { toArabicDigits } from '../../core/digits';
import { useUi } from '../AppContext';
import { CURRENCY_SIGN_FONTS } from '../format';
import { IconName, PhIcon } from '../icons';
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
  return (
    <Text
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? spoken}
      numberOfLines={fit && Platform.OS !== 'web' ? 1 : numberOfLines}
      adjustsFontSizeToFit={fit}
      minimumFontScale={fit ? 0.5 : undefined}
      maxFontSizeMultiplier={2}
      style={[
        k === 1 ? base : { ...base, fontSize: base.fontSize * k, lineHeight: base.lineHeight * k },
        {
          color: color ?? (muted ? p.onSurfaceMuted : p.onSurface),
          textAlign: center ? 'center' : rtl ? 'right' : 'left',
          writingDirection: rtl ? 'rtl' : 'ltr',
        },
        style,
      ]}
    >
      {withCurrencySigns(
        arabicDigits ? withArabicDigits(children) : children,
        variant === 'body' || variant === 'small' || variant === 'hero' ? 'regular' : 'bold',
        // D-102: next to light hero figures a full-size sign outweighs the number; it steps back to 70 %.
        variant === 'hero' ? { fontSize: Math.round((StyleSheet.flatten([Type.hero, style])?.fontSize ?? 34) * HERO_SIGN_SCALE) } : undefined,
      )}
    </Text>
  );
}

/** Draw new currency signs (U+20C1 / U+20C3) with their bundled font; system fonts don't have them yet. */
const SIGN_RE = new RegExp(`([${Object.keys(CURRENCY_SIGN_FONTS).join('')}])`);
export const HERO_SIGN_SCALE = 0.7;
export function withCurrencySigns(c: ReactNode, weight: 'regular' | 'bold', size?: TextStyle): ReactNode {
  if (typeof c === 'string') {
    if (!SIGN_RE.test(c)) return c;
    return c.split(SIGN_RE).map((part, i) =>
      CURRENCY_SIGN_FONTS[part] ? (
        <Text key={i} style={{ fontFamily: CURRENCY_SIGN_FONTS[part][weight], ...size }}>
          {part}
        </Text>
      ) : (
        part
      ),
    );
  }
  if (Array.isArray(c)) return c.map((x) => withCurrencySigns(x, weight, size));
  return c;
}

function withArabicDigits(c: ReactNode): ReactNode {
  if (typeof c === 'string') return toArabicDigits(c);
  if (typeof c === 'number') return toArabicDigits(String(c));
  if (Array.isArray(c)) return c.map(withArabicDigits);
  return c;
}

/** App icon (Phosphor duotone by default); mirrors directional icons in RTL. */
export function Icon({ name, size = IconSize.xl, color, weight }: { name: IconName; size?: number; color?: string; weight?: 'duotone' | 'regular' }) {
  const { p, rtl } = useUi();
  return <PhIcon name={name} size={size} color={color ?? p.onSurface} weight={weight} rtl={rtl} />;
}

// -- layout -------------------------------------------------------------------
