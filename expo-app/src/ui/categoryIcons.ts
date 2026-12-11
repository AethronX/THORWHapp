import type { IconName } from './icons';
import { CATEGORY_ICON_NAMES } from './icons';
import raw from './categoryIcons.json';

/**
 * D-188 — the icon library for custom categories, picked for people aged 18–45 in the Gulf:
 * grooming, coffee, the gym, subscriptions, pets, gifts, travel… Source of truth is
 * `categoryIcons.json` (also read by scripts/gen-icons.py). A `code` is stored in the
 * database: never renumber or reuse one. 0..11 stay the built-in categories.
 */
export type CategoryIconGroup = 'food' | 'home' | 'transport' | 'care' | 'health' | 'fun' | 'tech' | 'family' | 'work' | 'money' | 'travel';

export type CategoryIconEntry = { key: IconName; code: number; group: CategoryIconGroup; ar: string; en: string };

export const CATEGORY_ICON_LIBRARY: readonly CategoryIconEntry[] = raw as unknown as CategoryIconEntry[];

export const CATEGORY_ICON_GROUPS: readonly CategoryIconGroup[] = ['food', 'home', 'transport', 'care', 'health', 'fun', 'tech', 'family', 'work', 'money', 'travel'];

export const GROUP_LABELS: Record<CategoryIconGroup, { ar: string; en: string }> = {
  food: { ar: 'طعام وشراب', en: 'Food & drink' },
  home: { ar: 'المنزل', en: 'Home' },
  transport: { ar: 'التنقل', en: 'Getting around' },
  care: { ar: 'العناية والأزياء', en: 'Care & fashion' },
  health: { ar: 'الصحة والرياضة', en: 'Health & sport' },
  fun: { ar: 'الترفيه والهوايات', en: 'Fun & hobbies' },
  tech: { ar: 'التقنية والاشتراكات', en: 'Tech & subscriptions' },
  family: { ar: 'الأسرة والحيوانات', en: 'Family & pets' },
  work: { ar: 'العمل والتعلم', en: 'Work & learning' },
  money: { ar: 'المال والعطاء', en: 'Money & giving' },
  travel: { ar: 'السفر', en: 'Travel' },
};

/** The first things a young adult adds: shown as one-tap suggestions (name + icon) on «add a category». */
export const SUGGESTED_KEYS: readonly string[] = [
  'ciScissors', 'ciCoffee', 'ciBarbell', 'ciPlayCircle', 'ciGameController', 'ciPawPrint', 'ciGift', 'ciAirplane',
  'ciTShirt', 'ciFlowerLotus', 'ciGasPump', 'ciCarProfile', 'ciHandHeart', 'ciSmiley', 'ciStudent', 'ciHamburger',
];

const BY_CODE = new Map(CATEGORY_ICON_LIBRARY.map((e) => [e.code, e]));

/** The icon for a stored code: built-ins 0..11, library 100+, anything unknown → «other». */
export function iconForCode(code: number): IconName {
  if (code >= 0 && code < CATEGORY_ICON_NAMES.length) return CATEGORY_ICON_NAMES[code];
  return BY_CODE.get(code)?.key ?? 'catOther';
}

export const entryLabel = (e: CategoryIconEntry, locale: string): string => (locale === 'ar' ? e.ar : e.en);
