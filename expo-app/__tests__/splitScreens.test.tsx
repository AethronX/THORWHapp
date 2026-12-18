import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Share } from 'react-native';

import { currencyFromCode } from '../src/core/currency';
import { ME, owedToMe } from '../src/domain/split';
import SplitGroupScreen, { splitMessage } from '../src/features/gulf/SplitGroupScreen';
import SplitGroupsScreen, { splitNames } from '../src/features/gulf/SplitGroupsScreen';
import ZakatScreen from '../src/features/gulf/ZakatScreen';
import { AppController } from '../src/state/appController';
import { AppProvider } from '../src/ui/AppContext';
import { ar } from '../src/ui/i18n/ar';
import { SqlJsDriver } from './helpers/sqlJsDriver';

/** D-246: «القَطّة» end to end — a group, a shared cost with my share in my spending, a treat, settling, the message. */
let mockId = '';
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useLocalSearchParams: () => ({ id: mockId }),
  router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn(), canGoBack: () => true },
}));

const now = new Date(2027, 2, 1, 10);
async function app() {
  const a = new AppController(new SqlJsDriver(), () => now);
  await a.init();
  await a.completeOnboarding({ currency: currencyFromCode('OMR') });
  return a;
}
const wrap = (a: AppController, el: React.ReactElement) => render(<AppProvider controller={a}>{el}</AppProvider>);

test('friend names split on Arabic and Latin commas, trimmed, no repeats', () => {
  expect(splitNames('أحمد، سالم , أحمد,\n خالد ,')).toEqual(['أحمد', 'سالم', 'خالد']);
});

test('create a group from the list; it opens the group', async () => {
  const a = await app();
  wrap(a, <SplitGroupsScreen />);
  fireEvent.press(screen.getByTestId('groups.add'));
  fireEvent.press(screen.getByTestId('groups.create'));
  await waitFor(() => expect(screen.getByText(ar.splitErr.name)).toBeTruthy());
  fireEvent.changeText(screen.getByTestId('groups.name'), 'رحلة صلالة');
  fireEvent.changeText(screen.getByTestId('groups.friends'), 'أحمد، سالم');
  fireEvent.press(screen.getByTestId('groups.create'));
  await waitFor(() => expect(a.getState().splitGroups).toHaveLength(1));
  const g = a.getState().splitGroups[0];
  expect(g.members.map((m) => m.name)).toEqual(['', 'أحمد', 'سالم']);
  expect(mockPush).toHaveBeenCalledWith(`/group/${g.id}`);
  await waitFor(() => expect(screen.getByTestId(`groups.net.${g.id}`)).toHaveTextContent(ar.splitEven));
  await a.dispose();
});

test('a shared cost puts my share in my spending; a treat owes nothing; settling clears the plan', async () => {
  const a = await app();
  mockId = await a.createSplitGroup('رحلة صلالة', ['أحمد', 'سالم']);
  wrap(a, <SplitGroupScreen />);
  const before = a.getState().expenses.length;

  // I paid 30.000 for fuel, shared by all three, my share (10.000) into my spending.
  fireEvent.press(screen.getByTestId('group.addCost'));
  fireEvent.changeText(screen.getByTestId('group.cost.title'), 'بنزين');
  fireEvent.changeText(screen.getByTestId('group.cost.amount'), '30');
  fireEvent.press(screen.getByTestId('group.cost.save'));
  await waitFor(() => expect(a.getState().splitGroups[0].expenses).toHaveLength(1));
  await waitFor(() => expect(a.getState().expenses.length).toBe(before + 1));
  expect(a.getState().expenses.some((e) => e.amountMinor === 10000)).toBe(true);

  // Ahmed treats everyone to dinner (12.000): «عليّ» — nobody owes anything for it, nothing goes to my spending.
  fireEvent.press(screen.getByTestId('group.addCost'));
  fireEvent.changeText(screen.getByTestId('group.cost.title'), 'عشاء');
  fireEvent.changeText(screen.getByTestId('group.cost.amount'), '12');
  fireEvent.press(screen.getByTestId('group.payer.m1'));
  fireEvent.press(screen.getByTestId('group.treat'));
  fireEvent.press(screen.getByTestId('group.cost.save'));
  await waitFor(() => expect(a.getState().splitGroups[0].expenses).toHaveLength(2));
  expect(a.getState().splitGroups[0].expenses[1]).toMatchObject({ paidBy: 'm1', among: ['m1'] });
  expect(a.getState().expenses.length).toBe(before + 1);

  // Friends owe me 20.000 (10 each): two transfers to me; it feeds zakat's "owed to you".
  const g = a.getState().splitGroups[0];
  expect(owedToMe([g])).toBe(20000);
  await waitFor(() => expect(screen.getByTestId(`group.plan.m1.${ME}`)).toBeTruthy());
  expect(screen.getByTestId(`group.plan.m2.${ME}`)).toBeTruthy();

  // The message is polite and complete.
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
  fireEvent.press(screen.getByTestId('group.share'));
  const msg = (share.mock.calls[0][0] as { message: string }).message;
  expect(msg).toContain('رحلة صلالة');
  expect(msg).toContain('أحمد يحوّل لي');
  expect(msg).toContain(ar.splitMsgThanks);
  share.mockRestore();

  // Ahmed pays me back; then Salem: all settled.
  fireEvent.press(screen.getByTestId(`group.settle.m1.${ME}`));
  await waitFor(() => expect(a.getState().splitGroups[0].settlements).toHaveLength(1));
  await waitFor(() => expect(screen.queryByTestId(`group.plan.m1.${ME}`)).toBeNull());
  fireEvent.press(screen.getByTestId(`group.settle.m2.${ME}`));
  await waitFor(() => expect(a.getState().splitGroups[0].settlements).toHaveLength(2));
  await waitFor(() => expect(screen.queryByTestId("group.plan")).toBeNull());
  expect(screen.getByTestId('group.net')).toHaveTextContent(ar.splitEven);
  expect(splitMessage(a.getState().splitGroups[0], ar, (m) => String(m))).toContain(ar.splitMsgEven);

  // Deleting the group asks first; the expense recorded for my share stays (a financial record).
  const alert = jest.spyOn(Alert, 'alert');
  fireEvent.press(screen.getByTestId('group.delete'));
  alert.mock.calls[0][2]!.find((b) => b.style === 'destructive')!.onPress!();
  await waitFor(() => expect(a.getState().splitGroups).toHaveLength(0));
  expect(a.getState().expenses.length).toBe(before + 1);
  alert.mockRestore();
  await a.dispose();
});

test('zakat prefills "owed to you" from what friends owe', async () => {
  const a = await app();
  const id = await a.createSplitGroup('عشاء', ['أحمد']);
  await a.addSplitExpense(id, { title: 'مطعم', amountMinor: 8000, paidBy: ME, among: [ME, 'm1'] });
  wrap(a, <ZakatScreen />);
  await waitFor(() => expect(screen.getByDisplayValue('4.000')).toBeTruthy());
  await a.dispose();
});
