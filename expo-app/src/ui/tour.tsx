import { router, usePathname } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { type LayoutRectangle, Pressable, useWindowDimensions, View } from 'react-native';

import { useAppState, useController, useUi } from './AppContext';
import { Button, T } from './components';
import { haptic } from './feedback';
import { Radii, Space, Fixed } from './theme';

/**
 * The first-run tour (D-182): after the questions and the plan, Home opens and a short tour points at the real
 * controls, one at a time, in the language the user chose. «Next» moves on, «Skip» leaves; the last card offers the
 * first expense. It is shown once (setting `tour_done`) and never again, and it never blocks the app: it only draws
 * on top of the screen and every step has a way out.
 *
 * Targets register themselves with `useTourTarget(id)` (a callback ref), so the tour measures the real element and
 * follows it on any phone size, text size or language direction.
 */
type TourNode = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };
const targets = new Map<string, TourNode>();
/** Test seam: lets a test give the registered views a position (jest has no layout). */
export const tourTargetsForTest = targets;

/** Attach the returned ref to the view the tour should point at. */
export function useTourTarget(id: string) {
  return useCallback(
    (node: unknown) => {
      if (node) targets.set(id, node as TourNode);
      else targets.delete(id);
    },
    [id],
  );
}

export type TourStep = { id: string | null; title: string; body: string };

export function tourSteps(s: ReturnType<typeof useUi>['s']): TourStep[] {
  return [
    { id: 'headline', title: s.tourHeadlineTitle, body: s.tourHeadlineBody },
    { id: 'eye', title: s.tourEyeTitle, body: s.tourEyeBody },
    { id: 'quick', title: s.tourQuickTitle, body: s.tourQuickBody },
    { id: 'add', title: s.tourAddTitle, body: s.tourAddBody },
    { id: 'tabs', title: s.tourTabsTitle, body: s.tourTabsBody },
    { id: null, title: s.tourFirstTitle, body: s.tourFirstBody },
  ];
}

const PAD = 6;
const DIM = Fixed.scrimTour;

export function Tour() {
  const st = useAppState();
  const c = useController();
  const { s, p } = useUi();
  const pathname = usePathname();
  const win = useWindowDimensions();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<LayoutRectangle | null>(null);
  const [ready, setReady] = useState(false);
  const steps = tourSteps(s);
  const step = steps[i];
  const active = st.status === 'ready' && st.onboarded && !st.tourDone && pathname === '/';

  // Wait for the home screen to finish its entrance, then start.
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setReady(true), 700);
    return () => clearTimeout(t);
  }, [active]);

  // Measure the current target; a step whose target is missing is skipped rather than shown pointing at nothing.
  useEffect(() => {
    if (!active || !ready || !step) return;
    if (step.id === null) return;
    const node = targets.get(step.id);
    const t = setTimeout(() => (node ? node.measureInWindow((x, y, w, h) => setRect({ x, y, width: w, height: h })) : setI((n) => Math.min(n + 1, steps.length - 1))), 120);
    return () => clearTimeout(t);
  }, [active, ready, step, steps.length, win.width, win.height]);

  const done = useCallback(() => c.setTourDone(), [c]);
  if (!active || !ready || !step) return null;
  const last = i === steps.length - 1;
  const targeted = step.id !== null;
  if (targeted && !rect) return null;

  const hole = rect ? { x: Math.max(0, rect.x - PAD), y: Math.max(0, rect.y - PAD), w: rect.width + PAD * 2, h: rect.height + PAD * 2 } : null;
  const below = hole ? hole.y + hole.h / 2 < win.height / 2 : true;
  const cardPos = !hole ? { top: win.height * 0.28 } : below ? { top: Math.min(hole.y + hole.h + Space.md, win.height - 280) } : { bottom: Math.max(win.height - hole.y + Space.md, 24) };

  const finish = (addFirst: boolean) => {
    haptic.tap();
    void done();
    if (addFirst) router.push('/quick-add');
  };

  return (
    <View testID="tour" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} accessibilityViewIsModal>
      {hole ? (
        <>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hole.y, backgroundColor: DIM }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: hole.y + hole.h, bottom: 0, backgroundColor: DIM }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: hole.x, top: hole.y, height: hole.h, backgroundColor: DIM }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: hole.x + hole.w, right: 0, top: hole.y, height: hole.h, backgroundColor: DIM }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: Radii.lg, borderWidth: 2, borderColor: Fixed.white }} />
          {/* Taps on the dimmed screen do nothing: the tour is moved only by its own buttons. */}
          <Pressable accessible={false} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        </>
      ) : (
        <Pressable accessible={false} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: DIM }} />
      )}

      <View
        accessibilityLiveRegion="polite"
        style={{ position: 'absolute', left: Space.lg, right: Space.lg, ...cardPos, alignSelf: 'center', maxWidth: 440, borderRadius: Radii.lg, backgroundColor: p.surface, padding: Space.lg, gap: Space.md }}
      >
        <T variant="small" color={p.onSurfaceMuted} testID="tour.count">
          {s.tourCount(i + 1, steps.length)}
        </T>
        <T variant="title" testID="tour.title">
          {step.title}
        </T>
        <T variant="body" color={p.onSurfaceMuted}>
          {step.body}
        </T>
        {last ? (
          <View style={{ gap: Space.sm }}>
            <Button label={s.tourFirstAction} onPress={() => finish(true)} testID="tour.first" />
            <Button label={s.tourLater} kind="text" onPress={() => finish(false)} testID="tour.later" />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Space.md }}>
            <Pressable accessibilityRole="button" onPress={() => finish(false)} hitSlop={Space.sm} testID="tour.skip">
              <T variant="label" color={p.onSurfaceMuted}>
                {s.tourSkip}
              </T>
            </Pressable>
            <Button
              label={s.tourNext}
              onPress={() => {
                haptic.tap();
                setRect(null);
                setI(i + 1);
              }}
              testID="tour.next"
            />
          </View>
        )}
      </View>
    </View>
  );
}
