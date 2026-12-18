import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { currencyFromCode } from '../src/core/currency';
import JamiyaScreen from '../src/features/gulf/JamiyaScreen';
import ZakatScreen from '../src/features/gulf/ZakatScreen';
import { AppController } from '../src/state/appController';
import { dueBeforePayday, upcoming } from '../src/state/selectors';
import { AppProvider } from '../src/ui/AppContext';
import { SqlJsDriver } from './helpers/sqlJsDriver';

/** D-245: the Gulf screens — jamʿiya and zakat — work end to end from the user's own numbers. */
const now = new Date(2027, 2, 1, 10); // 1 March 2027

async function app() {
  const a = new AppController(new SqlJsDriver(), () => now);
  await a.init();
  await a.completeOnboarding({ currency: currencyFromCode('OMR') });
  return a;
}

const wrap = (a: AppController, el: React.ReactElement) => render(<AppProvider controller={a}>{el}</AppProvider>);

test('add a jamʿiya: the card shows the turn and position; the next share joins commitments and is held back', async () => {
  const a = await app();
  wrap(a, <JamiyaScreen />);
  expect(screen.getByTestId('jamiya')).toBeTruthy();
  fireEvent.press(screen.getByTestId('jamiya.add'));
  // Saving empty shows the problems and saves nothing.
  fireEvent.press(screen.getByTestId('jamiya.save'));
  await waitFor(() => expect(a.getState().jamiyas).toHaveLength(0));

  fireEvent.changeText(screen.getByTestId('jamiya.name'), 'جمعية الدوام');
  fireEvent.changeText(screen.getByTestId('jamiya.share'), '100');
  fireEvent.changeText(screen.getByTestId('jamiya.members'), '10');
  fireEvent.changeText(screen.getByTestId('jamiya.turn'), '٤'); // Arabic digits are accepted
  fireEvent.press(screen.getByTestId('jamiya.start.prev')); // February 2027
  fireEvent.press(screen.getByTestId('jamiya.day.5'));
  fireEvent.press(screen.getByTestId('jamiya.save'));
  await waitFor(() => expect(a.getState().jamiyas).toHaveLength(1));
  const j = a.getState().jamiyas[0];
  expect(j).toMatchObject({ name: 'جمعية الدوام', shareMinor: 100000, members: 10, myTurn: 4, start: { year: 2027, month: 2 }, payDay: 5 });

  // 1 March: one share paid (5 Feb); the turn is May; the next share is 5 March.
  await waitFor(() => expect(screen.getByTestId(`jamiya.paid.${j.id}`)).toHaveTextContent(/1/));
  const st = a.getState();
  const next = upcoming(st, 10).find((x) => x.kind === 'jamiya');
  expect(next).toMatchObject({ key: `jam:${j.id}`, amountMinor: 100000, inDays: 4 });
  expect(dueBeforePayday(st, 10).some((x) => x.name === 'جمعية الدوام' && x.amountMinor === 100000)).toBe(true);

  // Stop tracking asks first and leaves everything else alone.
  const alert = jest.spyOn(Alert, 'alert');
  fireEvent.press(screen.getByTestId(`jamiya.remove.${j.id}`));
  const buttons = alert.mock.calls[0][2]!;
  buttons.find((b) => b.style === 'destructive')!.onPress!();
  await waitFor(() => expect(a.getState().jamiyas).toHaveLength(0));
  alert.mockRestore();
  await a.dispose();
});

test('jamʿiyas survive a restart (stored in settings)', async () => {
  const d = new SqlJsDriver();
  const a = new AppController(d, () => now);
  await a.init();
  await a.saveJamiya({ name: 'x', shareMinor: 5000, members: 3, myTurn: 2, payDay: 1, start: { year: 2027, month: 1 } });
  await expect(a.saveJamiya({ name: '', shareMinor: 5000, members: 3, myTurn: 2, payDay: 1, start: { year: 2027, month: 1 } })).rejects.toThrow();
  await a.dispose();
  const b = new AppController(d, () => now);
  await b.init();
  expect(b.getState().jamiyas.map((x) => x.name)).toEqual(['x']);
  await b.dispose();
});

test('zakat: no price → asks for it; with a price it computes 2.5 % above the nisab and remembers the price', async () => {
  const a = await app();
  wrap(a, <ZakatScreen />);
  expect(screen.getByTestId('zakat.verdict')).toHaveTextContent(/سعر غرام الذهب|gold price/);
  fireEvent.changeText(screen.getByTestId('zakat.cashMinor'), '5000');
  fireEvent.changeText(screen.getByTestId('zakat.goldPrice'), '40');
  fireEvent(screen.getByTestId('zakat.goldPrice'), 'blur');
  // 5,000 ≥ nisab 3,400 → 125.000
  await waitFor(() => expect(screen.getByTestId('zakat.amount')).toHaveTextContent(/125/));
  await waitFor(() => expect(a.getState().goldPrice?.priceMinor).toBe(40000));
  fireEvent.changeText(screen.getByTestId('zakat.dueDebtsMinor'), '2000');
  await waitFor(() => expect(screen.getByTestId('zakat.verdict')).toHaveTextContent(/3,?400|٣٬?٤٠٠/));
  await a.dispose();
});
