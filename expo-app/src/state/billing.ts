import type { PlusProductId } from '../domain/plus';

/**
 * Store billing behind one interface. The app ships with `noBilling`: nothing
 * can be bought and nothing is charged. A StoreKit / Play Billing adapter
 * (e.g. expo-iap, needs a development build) plugs in here once the owner has
 * approved it and created the products — no screen changes needed.
 */
export interface Billing {
  /** False while no store adapter is installed: the paywall says so instead of offering a button that cannot work. */
  readonly available: boolean;
  /** Localised price strings from the store, never hard-coded. */
  prices(): Promise<Partial<Record<PlusProductId, string>>>;
  /** Resolves true when the store confirms an active entitlement. */
  purchase(productId: PlusProductId): Promise<boolean>;
  restore(): Promise<boolean>;
}

export const noBilling: Billing = {
  available: false,
  prices: async () => ({}),
  purchase: async () => false,
  restore: async () => false,
};
