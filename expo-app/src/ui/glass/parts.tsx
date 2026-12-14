/**
 * D-231: the glass design system's containers. Each is a thin skin over `GlassSurface` with its own level, so
 * the blur, opacity, border, radius and shadow come from tokens.ts and never from a screen.
 *
 *   GlassSurface   the base (system.tsx)            GlassCard         a content card
 *   GlassHeader    a pinned page header             GlassNavigation   a capsule of segments / chips
 *   GlassBottomBar the floating tab capsule         GlassModal        a bottom sheet over a dimmed, blurred scrim
 *   GlassFloatingActionButton  the round add button
 *
 * Their content-aware siblings live next to the components they skin: `GlassButton` (components/Buttons),
 * `GlassInput` (components/Inputs) and `GlassStatCard` (premium).
 */
import type { ReactNode } from 'react';
import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import { Modal, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useUi } from '../AppContext';
import { Fin, Fixed, glassTokens, Radii, withAlpha } from '../theme';
import { GLASS_LEVELS, GLASS_RADIUS, type GlassLevel } from './tokens';
import { GlassSurface, liquidGlass, useReduceTransparency } from './system';

/** A content card: the one card look. `hero` adds the blur layer for a card that sits over the page's band. */
export function GlassCard({ children, style, testID, level = 'card', pad = Fin.pad, gap = Fin.gap, accessibilityLabel }: { accessibilityLabel?: string; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; level?: Extract<GlassLevel, 'card' | 'hero' | 'stat'>; pad?: number; gap?: number }) {
  return (
    <GlassSurface level={level} testID={testID} accessibilityLabel={accessibilityLabel} style={[{ padding: pad, gap }, style]}>
      {children}
    </GlassSurface>
  );
}

/** A pinned page header: the system's Liquid Glass where it exists, else a blurred pane that frosts what scrolls under it. */
export function GlassHeader({ children, style, raised = false }: { children?: ReactNode; style?: StyleProp<ViewStyle>; raised?: boolean }) {
  const { p } = useUi();
  const solid = useReduceTransparency();
  if (liquidGlass() && !solid) {
    return (
      <GlassView glassEffectStyle="regular" style={style}>
        {children}
      </GlassView>
    );
  }
  const g = glassTokens(p.dark);
  return (
    <GlassSurface level="header" radius={0} style={[{ borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: raised ? (solid ? p.outline : withAlpha(g.edge, g.edgeAlpha + 0.12)) : 'transparent' }, style]}>
      {children}
    </GlassSurface>
  );
}

/** A capsule that holds segments or chips (range tabs, filters): glass, with the chosen segment filled in the brand colour by its owner. */
export function GlassNavigation({ children, style, testID, accessibilityRole }: { children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; accessibilityRole?: 'tablist' }) {
  return (
    <GlassSurface level="chip" radius={GLASS_RADIUS.pill} testID={testID} accessibilityRole={accessibilityRole} style={[{ flexDirection: 'row', gap: 4, padding: 3 }, style]}>
      {children}
    </GlassSurface>
  );
}

/** The floating tab capsule (or its close circle): Liquid Glass on iOS 26, else a blurred, rimmed pane; solid when `glass` is false. */
export function GlassBottomBar({ glass, style, children }: { glass: boolean; style: ViewStyle[]; children: ReactNode }) {
  if (!glass) return <View style={style}>{children}</View>;
  if (liquidGlass()) {
    return (
      <GlassView glassEffectStyle="regular" isInteractive style={style}>
        {children}
      </GlassView>
    );
  }
  const radius = StyleSheet.flatten(style)?.borderRadius;
  return (
    <GlassSurface level="bar" radius={typeof radius === 'number' ? radius : GLASS_RADIUS.pill} style={style}>
      {children}
    </GlassSurface>
  );
}

/** The round add button: the brand colour with a mint rim and an emerald glow, or Liquid Glass tinted with it. Prominent, not loud. */
export function GlassFloatingActionButton({ size = 56, children, style }: { size?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { p } = useUi();
  const round = { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' } as const;
  if (liquidGlass()) {
    return (
      <GlassView glassEffectStyle="regular" tintColor={p.primary} isInteractive style={[round, style]}>
        {children}
      </GlassView>
    );
  }
  const g = glassTokens(p.dark);
  return (
    <View
      style={[
        round,
        {
          backgroundColor: p.primary,
          borderWidth: 1,
          borderColor: withAlpha(g.rim, p.dark ? 0.28 : 0.5),
          // An emerald glow: the pane's own colour, soft, never white halo.
          ...(Platform.OS === 'ios' ? { shadowColor: p.primary, shadowOpacity: p.dark ? 0.5 : 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } } : { elevation: 6 }),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** The dimmed, softly blurred layer behind a sheet. Tapping it is the owner's job (it is a plain absolute-fill view). */
export function GlassScrim({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const { p } = useUi();
  const solid = useReduceTransparency();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.dark ? Fixed.scrimDark : Fixed.scrimLight }, style]}>
      {!solid && Platform.OS !== 'android' && <BlurView pointerEvents="none" intensity={GLASS_LEVELS.stat.blur / 1.2} tint={glassTokens(p.dark).tint} style={StyleSheet.absoluteFill} />}
      {children}
    </View>
  );
}

/** The sheet itself: a high-opacity pane (it holds dates and amounts) with the large top radii and a hairline. */
export function GlassSheet({ children, style, testID }: { children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <GlassSurface level="modal" radius={0} testID={testID} style={[{ borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, borderBottomWidth: 0 }, style]}>
      {children}
    </GlassSurface>
  );
}

/** A modal sheet: scrim + glass sheet. For screens that need no custom animation. */
export function GlassModal({ visible, onClose, children, testID }: { visible: boolean; onClose: () => void; children?: ReactNode; testID?: string }) {
  const { rtl } = useUi();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {/* A modal renders outside the app's root view, so it restates the reading direction. */}
      <View style={{ flex: 1, direction: rtl ? 'rtl' : 'ltr', justifyContent: 'flex-end' }}>
        <GlassScrim>
          <View style={StyleSheet.absoluteFill} onTouchEnd={onClose} />
        </GlassScrim>
        <GlassSheet testID={testID} style={{ alignSelf: 'center', width: '100%', maxWidth: 560, padding: Fin.pad, gap: Fin.gap }}>
          {children}
        </GlassSheet>
      </View>
    </Modal>
  );
}
