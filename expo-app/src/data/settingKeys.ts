/** Keys of the `settings` table: one place, shared by the repository and backup. */
export const SettingKeys = {
  currency: 'currency',
  locale: 'locale',
  onboarded: 'onboarded',
  themeMode: 'theme_mode',
  /** Questionnaire answers (JSON, validated by parseProfile on read). */
  profile: 'profile',
  /** '1' = ask for biometrics / device passcode on open. */
  appLock: 'app_lock',
  /** '1' = mask amounts on screen (privacy in public). */
  hideAmounts: 'hide_amounts',
  /** '0' = haptic feedback off. */
  haptics: 'haptics',
  /** 'arab' = show Arabic-Indic digits (١٢٣); default Western (123). */
  digits: 'digits',
  /** 'classic' = «ر.ع.»-style abbreviations instead of the new official currency signs. */
  currencySign: 'currency_sign',
  /** JSON { guidanceId: "YYYY-MM" } — steps the user said "not now" to, per month. */
  dismissedGuidance: 'dismissed_guidance',
  /** ISO 3166-1 alpha-2 of where the user lives; decides the weekend (D-055). */
  country: 'country',
  /** JSON FeedPrefs (domain/feed.ts): what the «For you» card learned, on this device only. */
  feedPrefs: 'feed_prefs',
  /** JSON ReviewLog (domain/weeklyReview.ts): the last weekly review, its streak and the freedom days then. */
  weeklyReview: 'weekly_review',
  /** JSON EventLog (domain/events.ts): per-day event counts, device only (D-081). */
  events: 'usage_events',
  /** JSON NotifyPrefs (domain/notifyPlan.ts): which local reminders are on (D-081). */
  notify: 'notify_prefs',
  /** JSON ["YYYY-MM-DD", …]: days the user said nothing was spent; they keep the logging streak (D-118). */
  restDays: 'rest_days',
  /** JSON { "YYYY-MM": minor } — carry-over the user typed in by hand for a month (D-153). */
  carryOverrides: 'carry_overrides',
  /** JSON { amountMinor, day, label } — the salary the app records by itself on payday (D-156). */
  salaryPlan: 'salary_plan',
  /** JSON { "MERCHANT": categoryId } — which category each shop was filed under, learned from the bank-message flow (D-159). */
  merchantCats: 'merchant_cats',
  /** "YYYY-MM" of the month the automatic salary was last recorded for. */
  salaryApplied: 'salary_applied',
  /** JSON ["month", …]: which optional sections Home shows (D-125). */
} as const;
