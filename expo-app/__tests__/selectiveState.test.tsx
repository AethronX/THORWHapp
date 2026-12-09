/**
 * D-115: components subscribe to the slice of state they use. Text, icons and
 * every other piece that only needs strings and formatters (useUi) must not
 * re-render when the user's records change.
 */
import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { currencyFromCode } from '../src/core/currency';
import { AppController } from '../src/state/appController';
import { AppProvider, shallowEqual, useAppSelector, useUi } from '../src/ui/AppContext';
import { SqlJsDriver } from './helpers/sqlJsDriver';

let app: AppController;
const now = new Date(2026, 9, 15, 12, 0);

beforeEach(async () => {
  app = new AppController(new SqlJsDriver(), () => now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 800000, incomeLabel: 'Salary' });
});
afterEach(() => app.dispose());

const addCoffee = () => {
  const food = app.getState().categories.find((c) => c.key === 'food')!.id;
  return app.addExpense({ amountMinor: 500, categoryId: food, date: { year: 2026, month: 10, day: 15 }, note: '' });
};

test('a strings-only component ignores new records, and follows the language', async () => {
  let renders = 0;
  function Label() {
    renders++;
    const { s } = useUi();
    return <Text>{s.save}</Text>;
  }
  const view = render(
    <AppProvider controller={app}>
      <Label />
    </AppProvider>,
  );
  const first = renders;
  await act(addCoffee);
  expect(renders).toBe(first);
  await act(() => app.setLocale('en'));
  expect(renders).toBe(first + 1);
  expect(view.getByText('Save')).toBeTruthy();
});

test('a selected slice re-renders only when that slice changes', async () => {
  let renders = 0;
  const count = (st: ReturnType<AppController['getState']>) => ({ n: st.expenses.length });
  function Count() {
    renders++;
    const { n } = useAppSelector(count, shallowEqual);
    return <Text>{String(n)}</Text>;
  }
  const view = render(
    <AppProvider controller={app}>
      <Count />
    </AppProvider>,
  );
  const first = renders;
  await act(() => app.setHideAmounts(true));
  expect(renders).toBe(first);
  await act(addCoffee);
  expect(renders).toBe(first + 1);
  expect(view.getByText('1')).toBeTruthy();
});

test('shallowEqual compares fields, not identity', () => {
  expect(shallowEqual({ a: 1, b: 'x' }, { a: 1, b: 'x' })).toBe(true);
  expect(shallowEqual({ a: 1 }, { a: 2 })).toBe(false);
  expect(shallowEqual({ a: 1 }, { a: 1, b: 2 } as { a: number })).toBe(false);
});
