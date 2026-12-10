/** @jest-environment node */
import { currencyFromCode } from '../src/core/currency';
import { FinanceRepository } from '../src/data/repository';
import { migrate, migrateTo } from '../src/data/schema';
import { buildBackup } from '../src/domain/backup';
import { SCHEMA_VERSION } from '../src/data/schema';
import { netBalance } from '../src/domain/accounts';
import { AppController } from '../src/state/appController';
import { expenseTotal, incomeTotal } from '../src/state/selectors';
import { SqlJsDriver } from './helpers/sqlJsDriver';

let t = new Date(2026, 10, 20, 12).getTime();
const now = () => new Date(t);
const tick = () => (t += 1000);
const day = (d: number, month = 11) => ({ year: 2026, month, day: d });
let app: AppController;
const s = () => app.getState();
const food = () => s().categories.find((c) => c.key === 'food')!.id;

beforeEach(async () => {
  t = new Date(2026, 10, 20, 12).getTime();
  app = new AppController(new SqlJsDriver(), now);
  await app.init();
  await app.completeOnboarding({ currency: currencyFromCode('OMR'), monthlyIncomeMinor: 500000, incomeLabel: 'salary' });
  await app.addExpense({ amountMinor: 10000, categoryId: food(), date: day(3), note: 'before accounts' });
});
afterEach(() => app.dispose());

test('no accounts until the user adds one; the first one is the default and counts only what comes after its opening day (D-177)', async () => {
  expect(s().accounts).toEqual([]);
  await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 200000 });
  // The salary and the 3 Nov expense were recorded before the account: they are inside the typed balance.
  expect(s().accounts[0]).toMatchObject({ name: 'Bank', balanceMinor: 200000, isDefault: true });
  tick();
  await app.addIncome(100000, 'bonus');
  await app.addExpense({ amountMinor: 2500, categoryId: food(), date: day(20), note: 'after' });
  expect(s().accounts[0].balanceMinor).toBe(200000 + 100000 - 2500);
});

test('a transfer moves money between accounts and is neither income nor spending', async () => {
  await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 100000 });
  await app.addAccount({ name: 'Savings', kind: 'savings', openingMinor: 0 });
  const [bank, savings] = s().accounts;
  const spent = expenseTotal(s());
  const income = incomeTotal(s());
  const net = netBalance(s().accounts);
  tick();
  await app.addTransfer({ fromId: bank.id, toId: savings.id, amountMinor: 30000 });
  expect(s().accounts.find((a) => a.id === bank.id)!.balanceMinor).toBe(bank.balanceMinor - 30000);
  expect(s().accounts.find((a) => a.id === savings.id)!.balanceMinor).toBe(30000);
  expect(netBalance(s().accounts)).toBe(net);
  expect(expenseTotal(s())).toBe(spent);
  expect(incomeTotal(s())).toBe(income);
  expect(s().transfers).toHaveLength(1);
  await app.deleteTransfer(s().transfers[0].id);
  expect(s().accounts.find((a) => a.id === savings.id)!.balanceMinor).toBe(0);
});

test('an expense can be paid from a chosen account; editing it keeps the account', async () => {
  await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 100000 });
  await app.addAccount({ name: 'Card', kind: 'card', openingMinor: -5000 });
  const card = s().accounts[1];
  tick();
  await app.addExpense({ amountMinor: 4000, categoryId: food(), date: day(20), note: 'on card', accountId: card.id });
  expect(s().accounts[1].balanceMinor).toBe(-5000 - 4000);
  const e = s().expenses.find((x) => x.note === 'on card')!;
  await app.updateExpense({ ...e, accountId: undefined, amountMinor: 6000 });
  expect(s().accounts[1].balanceMinor).toBe(-5000 - 6000);
});

test('hiding an account folds its rows into the first one; the last account cannot be hidden', async () => {
  await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 100000 });
  await app.addAccount({ name: 'Card', kind: 'card', openingMinor: 0 });
  const [bank, card] = s().accounts;
  tick();
  await app.addExpense({ amountMinor: 4000, categoryId: food(), date: day(20), note: 'c', accountId: card.id });
  await app.archiveAccount(card.id);
  expect(s().accounts).toHaveLength(1);
  expect(s().accounts[0].balanceMinor).toBe(bank.balanceMinor - 4000);
  await expect(app.archiveAccount(bank.id)).rejects.toThrow();
});

test('bad transfers are refused', async () => {
  await app.addAccount({ name: 'A', kind: 'cash', openingMinor: 0 });
  await app.addAccount({ name: 'B', kind: 'cash', openingMinor: 0 });
  const [a, b] = s().accounts;
  await expect(app.addTransfer({ fromId: a.id, toId: a.id, amountMinor: 100 })).rejects.toThrow();
  await expect(app.addTransfer({ fromId: a.id, toId: b.id, amountMinor: 0 })).rejects.toThrow();
  await expect(app.addTransfer({ fromId: a.id, toId: 999, amountMinor: 100 })).rejects.toThrow();
});

test('accounts and transfers survive a backup and restore', async () => {
  await app.addAccount({ name: 'Bank', kind: 'bank', openingMinor: 100000 });
  await app.addAccount({ name: 'Savings', kind: 'savings', openingMinor: 0 });
  tick();
  await app.addTransfer({ fromId: s().accounts[0].id, toId: s().accounts[1].id, amountMinor: 1000 });
  const before = s().accounts.map((a) => [a.name, a.balanceMinor]);
  const file = JSON.stringify(buildBackup({ schemaVersion: SCHEMA_VERSION, now: now(), tables: await app.exportTables() }));
  await app.archiveAccount(s().accounts[1].id);
  const r = await app.restoreBackup(file);
  expect(r.ok).toBe(true);
  expect(s().accounts.map((a) => [a.name, a.balanceMinor])).toEqual(before);
  expect(s().transfers).toHaveLength(1);
});

test('a v3 database moves to v4 with every existing row intact and no accounts', async () => {
  const driver = new SqlJsDriver();
  const db = await driver.open();
  await migrateTo(db, 3);
  await db.run("INSERT INTO incomes (month, amount_minor, label, created_at, updated_at) VALUES ('2026-11', 100000, 'x', 0, 0)");
  await migrate(db);
  const repo = new FinanceRepository(db, now);
  expect((await repo.incomesFor({ year: 2026, month: 11 }))[0].amountMinor).toBe(100000);
  expect(await repo.accounts.balances()).toEqual([]);
  await db.close();
});
