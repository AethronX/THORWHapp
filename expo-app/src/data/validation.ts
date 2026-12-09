/** Input checks the repository runs before anything is written. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function positive(v: number) {
  if (!Number.isSafeInteger(v) || v <= 0) throw new ValidationError('Amount must be > 0');
}

export function nonBlank(s: string, what: string): string {
  const t = s.trim();
  if (t === '') throw new ValidationError(`${what} is empty`);
  return t;
}

export function nonNegative(minor: number) {
  if (!Number.isSafeInteger(minor) || minor < 0) throw new ValidationError('Amount must be zero or more');
}

/** Rate 0..100 % with at most 2 decimals → basis points; payment and remaining checked. */
export function validDebt(d: { name: string; remainingMinor: number; annualRatePercent: number; monthlyPaymentMinor: number; dueDay: number | null }) {
  const name = nonBlank(d.name, 'Debt name');
  positive(d.remainingMinor);
  nonNegative(d.monthlyPaymentMinor);
  const rateBp = Math.round(d.annualRatePercent * 100);
  if (!Number.isFinite(d.annualRatePercent) || rateBp < 0 || rateBp > 10000 || Math.abs(rateBp - d.annualRatePercent * 100) > 1e-6) {
    throw new ValidationError('Rate must be 0–100 with at most 2 decimals');
  }
  if (d.dueDay != null && (!Number.isInteger(d.dueDay) || d.dueDay < 1 || d.dueDay > 31)) throw new ValidationError('Due day must be 1–31');
  return { name, rateBp };
}
