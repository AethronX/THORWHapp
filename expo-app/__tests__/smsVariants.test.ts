import { currencyFromCode } from '../src/core/currency';
import { parseBankSms } from '../src/domain/smsParse';

const OMR = currencyFromCode('OMR');
const p = (t: string) => parseBankSms(t, OMR);

// Synthetic variants written in the same style as the real samples. NOT real bank text: they guard the rules, not the banks.
describe('message styles beyond the three real samples (D-209)', () => {
  it('ATM cash withdrawal in English', () => {
    expect(p('Cash withdrawal of OMR 20.000 from ATM using card ending 1234 on 10/12/2026. Avl Bal OMR XXXX')).toMatchObject({ kind: 'withdrawal', amountMinor: 20000, cardLast4: '1234' });
  });
  it('purchase with comma thousands and a named shop', () => {
    expect(p('Card of a/c XXXX used for OMR 1,250.500 at LULU HYPERMARKET on 09/12/2026 15:52:38. Avl Bal OMR XXXXX.')).toMatchObject({ kind: 'purchase', amountMinor: 1250500, merchant: 'LULU HYPERMARKET' });
  });
  it('Arabic purchase', () => {
    expect(p('تم خصم 4.250 ر.ع من بطاقتك المنتهية 5678 لدى المها للبترول')).toMatchObject({ kind: 'purchase', amountMinor: 4250, cardLast4: '5678' });
  });
  it('Arabic transfer', () => {
    expect(p('تم تحويل 15.000 ر.ع من حسابك إلى أحمد بتاريخ 10/12/2026')).toMatchObject({ kind: 'transfer', amountMinor: 15000 });
  });
  it('credit and salary are never expenses', () => {
    expect(p('OMR 600.000 credited to your a/c XXXX. Salary for December.')?.isCredit).toBe(true);
    expect(p('تم إيداع 50.000 ر.ع في حسابك')?.isCredit).toBe(true);
  });
  it('foreign currency is flagged, never converted', () => {
    expect(p('Card of a/c XXXX used for USD 12.00 at AMAZON on 09/12/2026. Avl Bal OMR XXXXX.')).toMatchObject({ currencyCode: 'USD', foreignCurrency: true });
  });
  it('verification codes and ads are ignored', () => {
    expect(p('Your OTP is 123456. Do not share it with anyone. OMR 5.000 payment')).toBeNull();
    expect(p('Get a loan up to OMR 10,000 today!')).toBeNull();
  });
});
