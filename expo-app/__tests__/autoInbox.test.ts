import { ingest, messageId, parsePending, removePending } from '../src/domain/autoInbox';
import { DEFAULT_CURRENCY as OMR } from '../src/core/currency';

const buy = 'تم خصم 3.500 ر.ع من بطاقتك المنتهية 1234 لدى كارفور';

describe('autoInbox (D-207)', () => {
  it('adds a purchase once and never stores the message text', () => {
    const a = ingest([], buy, OMR);
    expect(a.result).toBe('added');
    expect(a.list).toHaveLength(1);
    expect(JSON.stringify(a.list)).not.toContain('تم خصم');
    expect(ingest(a.list, buy, OMR).result).toBe('duplicate');
  });
  it('never turns a deposit or an unreadable text into an item', () => {
    expect(ingest([], 'تم إيداع راتب 500 ر.ع في حسابك', OMR).result).toBe('credit');
    expect(ingest([], 'مرحبا كيف حالك', OMR).result).toBe('unknown');
  });
  it('removes and parses safely', () => {
    const a = ingest([], buy, OMR);
    expect(removePending(a.list, a.item!.id)).toHaveLength(0);
    expect(parsePending('not json')).toEqual([]);
    expect(parsePending(JSON.stringify(a.list))).toEqual(a.list);
    expect(messageId('x')).toBe(messageId('x'));
  });
});
