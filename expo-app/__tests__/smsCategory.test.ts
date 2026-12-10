import { merchantKey, parseMerchantCats } from '../src/state/settingsParse';
import { smsCategoryGuess, topCategories } from '../src/domain/smsCategory';
import type { Category, Expense } from '../src/domain/models';

const cat = (id: number, extra: Partial<Category> = {}) => ({ id, key: null, name: `c${id}`, archived: false, ...extra }) as unknown as Category;
const exp = (categoryId: number, note: string) => ({ id: 1, amountMinor: 1000, categoryId, note, date: { year: 2026, month: 10, day: 1 } }) as unknown as Expense;

test('merchantKey ignores digits, punctuation and case', () => {
  expect(merchantKey('Al Maha  University FS #12')).toBe('AL MAHA UNIVERSITY FS');
  expect(merchantKey('')).toBe('');
});

test('parseMerchantCats is forgiving', () => {
  expect(parseMerchantCats(undefined)).toEqual({});
  expect(parseMerchantCats('not json')).toEqual({});
  expect(parseMerchantCats('{"A":3,"B":"x"}')).toEqual({ A: 3 });
});

test('a learned shop wins, an archived category is ignored, otherwise history guesses', () => {
  const cats = [cat(1), cat(2), cat(3, { archived: true })];
  expect(smsCategoryGuess('SHOP', 'SHOP', { SHOP: 2 }, [], cats)).toBe(2);
  expect(smsCategoryGuess('SHOP', 'SHOP', { SHOP: 3 }, [], cats)).toBeNull();
  expect(smsCategoryGuess('SHOP', 'SHOP', {}, [exp(1, 'SHOP')], cats)).toBe(1);
  expect(smsCategoryGuess('', null, {}, [], cats)).toBeNull();
});

test('topCategories ranks by use and skips archived', () => {
  const cats = [cat(1), cat(2), cat(3, { archived: true })];
  const top = topCategories([exp(2, 'a'), exp(2, 'b'), exp(1, 'c'), exp(3, 'd')], cats, 4);
  expect(top.map((c) => c.id)).toEqual([2, 1]);
});
