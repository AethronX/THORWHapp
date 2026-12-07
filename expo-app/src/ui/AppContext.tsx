import { currencyFromCode } from '../core/currency';
import { createContext, ReactNode, useContext, useMemo, useSyncExternalStore } from 'react';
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
  /** Text for screen readers: new currency signs spoken by name («ريال عماني»). */
  say: (text: string) => string;
}

export function useUi(): UiKit {
  const st = useAppState();
  const scheme = useColorScheme();
  const isDark = st.themeMode === 'dark' || (st.themeMode === 'system' && scheme === 'dark');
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
      say: (text: string) => speakSigns(text, st.locale),
    }),
    [st.locale, st.currency, isDark, st.hideAmounts, st.arabicDigits, st.classicSign],
  );
}
