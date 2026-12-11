import { currencyFromCode } from '../src/core/currency';
import { parseBankSms } from '../src/domain/smsParse';

import { looseAmount } from '../src/domain/smsParse';
const OMR = currencyFromCode('OMR');
const cases: [string, number | null][] = [
  ['Your a/c XX1234 is debited with RO 12.500 at LULU HYPERMARKET on 09-12-2026. Avl Bal RO 300.000', 12500],
  ['A purchase of OMR 5.000 was made on your card ending 1234 at CARREFOUR', 5000],
  ['Txn of RO 3.200 on card 1234 at SHELL MUSCAT. Available balance RO 90.100', 3200],
  ['تم خصم مبلغ 12.500 ر.ع. من بطاقتك المنتهية 1234 لدى كارفور', 12500],
  ['عملية شراء بمبلغ 4.300 ريال عماني لدى مطعم الفلاح', 4300],
  ['Spent OMR 8.000 on your Debit Card ending 5566 at TALABAT', 8000],
  ['You have paid OMR 15.000 to OOREDOO via your card', 15000],
  ['Dear customer, OMR 20.000 has been withdrawn from ATM using card 1234', 20000],
  ['تمت عملية على بطاقتك بقيمة 6.000 ر.ع لدى الصيدلية', 6000],
  ['POS Purchase RO12.500 BANK MUSCAT CARD 1234 SOHAR LULU', 12500],
  ['Debit: OMR 9.900 - NESTO HYPERMARKET - Card x1234', 9900],
  ['تم استخدام بطاقتك بمبلغ OMR 7.000 في مطعم البيت', 7000],
];
test.each(cases)('%s', (msg, minor) => {
  expect(parseBankSms(msg, OMR)?.amountMinor ?? null).toBe(minor);
});
test('an unreadable message still offers its first money-like number for confirmation, never saves it', () => {
  expect(looseAmount('عميلنا العزيز تمت حركة 12.500 على حسابك')).toBe('12.5' + '00');
  expect(looseAmount('رمز التحقق 123456')).toBeNull();
  expect(looseAmount('لا يوجد مبلغ هنا 2026')).toBeNull();
  expect(parseBankSms('عميلنا العزيز تمت حركة 12.500 على حسابك', OMR)).toBeNull();
});

test('real bank message: Card of a/c ... used for OMR 3.000 at ...', () => {
  const r = parseBankSms('Card of a/c 0429XXXXXXXX0017 used for OMR 3.000 at AL MAHA UNIVERSITY FS  on 09/12/2026 15:52:38. Avl Bal OMR 63.103.', OMR);
  expect(r).toMatchObject({ kind: 'purchase', amountMinor: 3000, currencyCode: 'OMR', merchant: 'AL MAHA UNIVERSITY FS', isCredit: false });
});

describe('real Bank Muscat-style English transfer message (D-207)', () => {
  it('reads a masked-recipient transfer as a transfer of 1.600', () => {
    const r = parseBankSms('Dear Customer, You have sent OMR 1.600 to UJJA####################SHIL from your a/c XXXXXXXXXXXXXXXX on 10/12/2026 21:11:46 using Mobile Payment services. Txn Id BMCT016378480542. Avl Bal OMR XXXX.', currencyFromCode('OMR'));
    expect(r).toMatchObject({ kind: 'transfer', amountMinor: 1600, currencyCode: 'OMR', isCredit: false, foreignCurrency: false });
    expect(r?.merchant).toBe('UJJA … SHIL');
  });
});

describe('real English deposit message (D-207)', () => {
  it('is a credit, so it never becomes an expense', () => {
    const r = parseBankSms('OMR 11.000 is credited to your a/c XXXXXXXXXXXXXX on 10/12/2026 14:04:43. New Available Balance is OMR XXXX', currencyFromCode('OMR'));
    expect(r).toMatchObject({ kind: 'credit', amountMinor: 11000, isCredit: true });
  });
});

describe('real English card payment message (D-207)', () => {
  it('is a purchase of 3.000 even when the shop name is masked', () => {
    const r = parseBankSms('Card of a/c XXXXXXXXXXXXXXX used for OMR 3.000 at XXXXXXXXXXXX  on 09/12/2026 15:52:38. Avl Bal OMR XXXXX.', currencyFromCode('OMR'));
    expect(r).toMatchObject({ kind: 'purchase', amountMinor: 3000, isCredit: false, foreignCurrency: false });
    expect(r?.merchant).toBeNull();
  });
});
