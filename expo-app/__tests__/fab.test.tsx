/**
 * The floating "add" button steps aside while the user reads (home plan, issue I1).
 * Part 1: the pure scroll rule. Part 2: a screen + button wired with the hook.
 */
import { AccessibilityInfo, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FAB_EDGE, FAB_SCROLL_SLOP, FAB_SCROLL_START, fabScrollStep, type FabScrollState, useFabOnScroll } from '../src/ui/fabScroll';
import { light } from '../src/ui/theme';

jest.mock('../src/ui/AppContext', () => ({
  useUi: () => ({ p: jest.requireActual('../src/ui/theme').light, rtl: true, s: {}, money: String, hidden: false }),
  useAppState: () => ({}),
  useController: () => ({}),
}));

// A tall page: 3,000 pt of content in an 800 pt viewport.
const PAGE = { viewport: 800, content: 3000 };
const run = (ys: number[], from: FabScrollState = FAB_SCROLL_START) => ys.reduce((st, y) => fabScrollStep(st, { y, ...PAGE }), from);

describe('fabScrollStep: the rule', () => {
  test('starts visible', () => {
    expect(FAB_SCROLL_START.hidden).toBe(false);
  });

  test('scrolling down past the slop hides it', () => {
    expect(run([100, 100 + FAB_SCROLL_SLOP + 1]).hidden).toBe(true);
  });

  test('jitter within the slop changes nothing', () => {
    const at400: FabScrollState = { hidden: false, anchor: 400, last: 400 };
    expect(run([404, 399, 405, 401], at400).hidden).toBe(false);
    const hidden = run([100, 300]);
    expect(hidden.hidden).toBe(true);
    expect(run([296, 302, 297], hidden).hidden).toBe(true);
  });

  test('a slow scroll (2 pt per event) still adds up and hides it', () => {
    const ys = Array.from({ length: 12 }, (_, i) => 200 + i * 2);
    expect(run(ys).hidden).toBe(true);
  });

  test('scrolling back up past the slop shows it again', () => {
    const down = run([100, 600]);
    expect(down.hidden).toBe(true);
    expect(run([600 - FAB_SCROLL_SLOP - 1], down).hidden).toBe(false);
  });

  test('a slow upward scroll also adds up', () => {
    const down = run([100, 600]);
    expect(run([598, 596, 594, 592, 590], down).hidden).toBe(false);
  });

  test('near the top it always shows', () => {
    const down = run([100, 600]);
    expect(run([FAB_EDGE], down).hidden).toBe(false);
    expect(run([-30], down).hidden).toBe(false); // iOS bounce above the top
  });

  test('at the end of the page it shows, because the bottom padding keeps content clear of it', () => {
    const end = PAGE.content - PAGE.viewport;
    expect(run([100, 1500, end]).hidden).toBe(false);
    expect(run([100, 1500, end + 40]).hidden).toBe(false); // bounce past the end
  });

  test('a page shorter than the screen never hides it', () => {
    let st = FAB_SCROLL_START;
    for (const y of [0, 10, 20, 15]) st = fabScrollStep(st, { y, viewport: 800, content: 700 });
    expect(st.hidden).toBe(false);
  });
});

// -- wired: a real ScrollView (Screen) and the real Fab ------------------------

// eslint-disable-next-line import/first
import { Fab, Screen } from '../src/ui/components';

function Page({ onPress }: { onPress: () => void }) {
  const fab = useFabOnScroll();
  return (
    <>
      <Screen testID="page" onScroll={fab.onScroll}>
        <Text>content</Text>
      </Screen>
      <Fab label="Add" onPress={onPress} testID="add" hidden={fab.hidden} />
    </>
  );
}

const scrollTo = (y: number) =>
  fireEvent.scroll(screen.getByTestId('page'), {
    nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width: 390, height: PAGE.viewport }, contentSize: { width: 390, height: PAGE.content } },
  });
// Hidden from screen readers means the default query cannot see it; ask for hidden elements too.
const wrap = () => screen.getByTestId('add.wrap', { includeHiddenElements: true });

describe('Fab wired to a scrolling screen', () => {
  test('visible and pressable at first', () => {
    const onPress = jest.fn();
    render(<Page onPress={onPress} />);
    expect(wrap().props.pointerEvents).toBe('box-none');
    expect(wrap().props.accessibilityElementsHidden).toBe(false);
    fireEvent.press(screen.getByTestId('add'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('scrolling down hides it from touch and from screen readers; scrolling up brings it back', () => {
    render(<Page onPress={jest.fn()} />);
    scrollTo(100);
    scrollTo(400);
    expect(wrap().props.pointerEvents).toBe('none');
    expect(wrap().props.accessibilityElementsHidden).toBe(true);
    expect(wrap().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(screen.queryByTestId('add')).toBeNull(); // the button itself is out of the accessibility tree
    expect(wrap().props.style.opacity).toBe(0); // Reduce Motion path in tests: no animation, final value at once

    scrollTo(300);
    expect(wrap().props.pointerEvents).toBe('box-none');
    expect(wrap().props.accessibilityElementsHidden).toBe(false);
    expect(wrap().props.style.opacity).toBe(1);
  });

  test('with a screen reader on, it never hides', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    render(<Page onPress={jest.fn()} />);
    await act(async () => {});
    scrollTo(100);
    scrollTo(400);
    expect(wrap().props.pointerEvents).toBe('box-none');
    expect(wrap().props.accessibilityElementsHidden).toBe(false);
    spy.mockRestore();
  });

  test('keeps its brand colour and 56 pt size', () => {
    render(<Page onPress={jest.fn()} />);
    const flat = JSON.stringify(screen.toJSON());
    expect(flat).toContain(light.primary);
    expect(flat).toContain('"width":56');
  });
});
