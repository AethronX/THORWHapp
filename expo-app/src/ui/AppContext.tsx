import { currencyFromCode } from '../core/currency';
import { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import type { AppController, AppState } from '../state/appController';
import { Strings } from './i18n';
import { stringsFor } from './voice';
import { currencySymbol, formatMoney, speakSigns } from './format';
import { dark, light, Palette } from './theme';

const Ctx = createContext<AppController | null>(null);

export function AppProvider({ controller, children }: { controller: AppController; children: ReactNode }) {
  return <Ctx.Provider value={controller}>{children}</Ctx.Provider>;
}

export function useController(): AppController {
  const c = useContext(Ctx);
  if (!c) throw new Error('AppProvider missing');
  return c;
}

/** Current immutable app state; re-renders on every change. */
export function useAppState(): AppState {
  const c = useController();
  return useSyncExternalStore(c.subscribe, c.getState, c.getState);
}

/** Field-by-field equality for small selected objects. */
export function shallowEqual<T extends object>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  const ka = Object.keys(a) as (keyof T)[];
  return ka.length === Object.keys(b).length && ka.every((k) => Object.is(a[k], b[k]));
}

/**
 * A slice of the app state; re-renders only when that slice changes (D-115).
 * The result is cached per state, so React sees a stable snapshot. Pass a
 * module-level selector where you can; an inline one works too.
 */
export function useAppSelector<T>(select: (s: AppState) => T, equal: (a: T, b: T) => boolean = Object.is): T {
  const c = useController();
  const cache = useRef<{ state: AppState; value: T } | null>(null);
  const get = useCallback(() => {
    const state = c.getState();
    const prev = cache.current;
    if (prev && prev.state === state) return prev.value;
    const next = select(state);
    const value = prev && equal(prev.value, next) ? prev.value : next;
    cache.current = { state, value };
    return value;
  }, [c, select, equal]);
  return useSyncExternalStore(c.subscribe, get, get);
}

const uiSlice = (st: AppState) => ({
  locale: st.locale,
  currency: st.currency,
  hideAmounts: st.hideAmounts,
  arabicDigits: st.arabicDigits,
  textScale: st.textScale,
  classicSign: st.classicSign,
  themeMode: st.themeMode,
});

export interface UiKit {
  s: Strings;
  p: Palette;
  rtl: boolean;
  /** Format minor units in the active currency and language (masked when amounts are hidden). */
  money: (minor: number, signed?: boolean) => string;
  /** An amount in ANOTHER currency (a holding's own), never converted (D-059). */
  moneyIn: (minor: number, currencyCode: string, signed?: boolean) => string;
  /** Amounts are masked ("hide amounts" privacy mode). */
  hidden: boolean;
  /** Draw digits as ١٢٣ (Arabic only). */
  arabicDigits: boolean;
  /** The in-app text size multiplier (D-167). */
  textScale: number;
  /** Text for screen readers: new currency signs spoken by name («ريال عماني»). */
  say: (text: string) => string;
}

/** Strings, palette and formatters. Subscribes only to the settings they depend on. */
export function useUi(): UiKit {
  const st = useAppSelector(uiSlice, shallowEqual);
  // D-124: dark is optional again (the owner's call); light stays the default. «حسب النظام» reads the phone.
  const system = useColorScheme();
  const isDark = st.themeMode === 'dark' || (st.themeMode === 'system' && system === 'dark');
  return useMemo(
    () => ({
      s: stringsFor(st.locale),
      p: isDark ? dark : light,
      rtl: st.locale === 'ar',
      money: (minor: number, signed = false) =>
        st.hideAmounts
          ? st.locale === 'ar'
            ? `••••\u00A0${currencySymbol(st.currency, st.locale, st.classicSign)}`
            : `${st.currency.code}\u00A0••••`
          : formatMoney(minor, st.currency, st.locale, signed, st.classicSign),
      moneyIn: (minor: number, code: string, signed = false) => {
        const c = currencyFromCode(code).code === code ? currencyFromCode(code) : { code, exponent: 2 };
        return st.hideAmounts ? `${code}\u00A0••••` : formatMoney(minor, c, st.locale, signed, st.classicSign);
      },
      hidden: st.hideAmounts,
      arabicDigits: st.locale === 'ar' && st.arabicDigits,
      textScale: st.textScale,
      say: (text: string) => speakSigns(text, st.locale),
    }),
    [st.locale, st.currency, st.hideAmounts, st.arabicDigits, st.textScale, st.classicSign, isDark],
  );
}
