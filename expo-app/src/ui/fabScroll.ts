import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, NativeScrollEvent, NativeSyntheticEvent, Platform } from 'react-native';

/**
 * The floating "add" button steps aside while the user reads (home plan, issue I1).
 *
 * A floating button always sits over some content. While it is visible, the
 * line under it cannot be read or tapped. So it hides while the user scrolls
 * down, and comes back:
 * - on any upward scroll;
 * - at the top of the page;
 * - at the end of the page. Every screen with the button keeps 120 pt of
 *   bottom padding, so nothing sits under it there.
 * With a screen reader on it never hides.
 */

/** Movement in one direction, in points, before the button reacts. Ignores jitter and bounce. */
export const FAB_SCROLL_SLOP = 8;
/** Distance from the top or the end of the content where the button always shows. */
export const FAB_EDGE = 24;

export type ScrollSample = { y: number; viewport: number; content: number };
/** `anchor` is where the current scroll direction started; `last` is the previous offset. */
export type FabScrollState = { hidden: boolean; anchor: number; last: number };

export const FAB_SCROLL_START: FabScrollState = { hidden: false, anchor: 0, last: 0 };

/** One scroll event → the next state. Pure, so the rule is unit-tested on its own. */
export function fabScrollStep(st: FabScrollState, s: ScrollSample): FabScrollState {
  const { y } = s;
  if (y <= FAB_EDGE || y + s.viewport >= s.content - FAB_EDGE) return { hidden: false, anchor: y, last: y };
  const dir = Math.sign(y - st.last);
  // A change of direction restarts the distance count from where it turned.
  const anchor = dir !== 0 && dir !== Math.sign(st.last - st.anchor) ? st.last : st.anchor;
  const moved = y - anchor;
  const hidden = moved > FAB_SCROLL_SLOP ? true : moved < -FAB_SCROLL_SLOP ? false : st.hidden;
  return { hidden, anchor, last: y };
}

/** True while a screen reader (VoiceOver or TalkBack) is running. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // react-native-web cannot detect a screen reader and always answers "true".
    // The app ships on iOS and Android only; on web (the design preview), assume none.
    if (Platform.OS === 'web') return;
    let alive = true;
    // Only a "true" changes anything, so a "false" answer schedules no render.
    // Promise.resolve: some environments (test mocks) return nothing here.
    Promise.resolve(AccessibilityInfo.isScreenReaderEnabled())
      .then((v) => {
        if (alive && v) setOn(true);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  return on;
}

/**
 * Connects a scrolling screen to its floating button:
 * `<Screen onScroll={fab.onScroll}>` and `<Fab hidden={fab.hidden} />`.
 */
export function useFabOnScroll(): { hidden: boolean; onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void } {
  const [hidden, setHidden] = useState(false);
  const reader = useScreenReader();
  const state = useRef<FabScrollState>(FAB_SCROLL_START);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    state.current = fabScrollStep(state.current, { y: contentOffset.y, viewport: layoutMeasurement.height, content: contentSize.height });
    setHidden(state.current.hidden);
  }, []);
  return { hidden: hidden && !reader, onScroll };
}
