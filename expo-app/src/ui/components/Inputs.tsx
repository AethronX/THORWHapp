/** Form inputs: text field and switch. */
import { useState } from 'react';
import { Platform, Switch, TextInput, TextInputProps, View } from 'react-native';
import { useUi } from '../AppContext';
import { glassLook, useReduceTransparency } from '../glass';
import { Fonts, Radii, Size, Space, Fixed } from '../theme';
import { T } from './Text';
import { Row } from './Layout';

export function Field({ label, error, hint, suffix, ltr, ...props }: TextInputProps & { label: string; error?: string | null; hint?: string; suffix?: string; ltr?: boolean }) {
  const { p, rtl, textScale } = useUi();
  const solid = useReduceTransparency();
  const pane = glassLook(p, 'input', solid);
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: Space.xs }}>
      <T variant="label" color={p.onSurfaceMuted}>
        {label}
      </T>
      <Row
        style={{
          // D-231: the glass input — a translucent pane; the brand ring on focus, the red ring on error.
          borderWidth: error || focused ? 2 : 1,
          borderColor: error ? p.negative : focused ? p.primary : pane.borderColor,
          borderTopColor: error ? p.negative : focused ? p.primary : pane.borderTopColor,
          borderRadius: Radii.md,
          backgroundColor: pane.backgroundColor,
          paddingHorizontal: Space.md,
          minHeight: Size.control,
        }}
      >
        <TextInput
          keyboardAppearance={p.dark ? 'dark' : 'light'}
          selectionColor={p.primary}
          accessibilityLabel={label}
          placeholder={hint}
          placeholderTextColor={p.textSubtle}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          maxFontSizeMultiplier={2}
          style={{
            flex: 1,
            // Lets the input shrink so a suffix (currency) stays inside the box.
            minWidth: 0,
            color: p.onSurface,
            fontFamily: Fonts.regular,
            fontSize: 16 * (textScale ?? 1),
            paddingVertical: Space.sm,
            textAlign: rtl ? 'right' : 'left',
            // Numbers are typed left-to-right even in Arabic.
            writingDirection: ltr ? 'ltr' : rtl ? 'rtl' : 'ltr',
            ...(ltr ? { fontVariant: ['tabular-nums'] as const } : null),
            // Craft audit: the box already draws its own focus ring (the brand border), so the browser's
            // second, black outline inside it is dropped on the web. Focus stays visible.
            ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
          }}
          {...props}
        />
        {suffix ? (
          <T variant="label" color={p.textSubtle}>
            {suffix}
          </T>
        ) : null}
      </Row>
      {error ? (
        <T variant="small" color={p.negative} testID={props.testID ? `${props.testID}.error` : undefined}>
          {error}
        </T>
      ) : null}
    </View>
  );
}

// -- feedback & status --------------------------------------------------------

/** Brand switch: emerald when on, clear track when off, white thumb on Android (iOS draws its own). */
export function Toggle({ value, onValueChange, testID, accessibilityLabel, disabled = false }: { value: boolean; onValueChange: (v: boolean) => void; testID?: string; accessibilityLabel?: string; disabled?: boolean }) {
  const { p } = useUi();
  return (
    <Switch
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      value={value}
      onValueChange={onValueChange}
      trackColor={{ true: p.primary, false: p.borderStrong }}
      ios_backgroundColor={p.borderStrong}
      thumbColor={Platform.OS === 'ios' ? undefined : Fixed.white}
      // D-094: react-native-web paints the 'on' knob teal unless told otherwise.
      {...(Platform.OS === 'web' ? { activeThumbColor: Fixed.white } : null)}
    />
  );
}

// -- shared panels ----------------------------------------------------------------

/** The glass input (named for the design system): `Field` is already drawn as one. */
export const GlassInput = Field;
