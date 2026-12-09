/**
 * Localised strings. Arabic is the default UI language; English is the
 * second. Both dictionaries share the `Strings` type, so a missing key is a
 * compile error. One file per language (D-112).
 */
import type { Locale } from '../../state/appController';
import { ar } from './ar';
import { en, type Strings } from './en';

export type { Strings };

export const STRINGS: Record<Locale, Strings> = { ar, en };
