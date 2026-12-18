/** Keys of the `settings` table: one place, shared by the repository and backup. */
export const SettingKeys = {
  currency: 'currency',
  locale: 'locale',
  onboarded: 'onboarded',
  /** '1' = the first-run tour was finished or skipped (D-182). */
  tourDone: 'tour_done',
  themeMode: 'theme_mode',
  homeStyle: 'home_style',
  /** JSON HomeLayout (domain/homeLayout.ts): which home sections are shown and whether secondary lines are dropped (D-232). */
  homeLayout: 'home_layout',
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
  /** Text size inside the app, on top of the phone's own: "1" | "1.15" | "1.3" (D-167). */
  textScale: 'text_scale',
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
  /** Epoch ms of the last full backup the user shared (D-174). */
  lastBackup: 'last_backup',
  /** JSON RecurringPlan[] (domain/recurringPlans.ts): fixed monthly payments the app records by itself (D-173). */
  recurringPlans: 'recurring_plans',
  /** JSON Jamiya[] (domain/jamiya.ts): the user's rotating savings groups (D-245). */
  jamiyas: 'jamiyas',
  /** JSON GoldPrice (domain/zakat.ts): the last gold price per gram the user typed, with its day (D-245). */
  goldPrice: 'gold_price',
  /** JSON SplitGroup[] (domain/split.ts): «القطّة» groups for splitting costs with friends (D-246). */
  splitGroups: 'split_groups',
  /** 1..28: the day the financial month starts (salary day); default 1 = calendar month (D-176). */
  cycleStart: 'cycle_start',
  /** JSON NetWorthPoint[]: one net-worth figure per month, latest wins (D-179). */
  netWorthHistory: 'net_worth_history',
  /** JSON [{m, score, parts}] — one health snapshot per month, no amounts (D-201). */
  healthHistory: 'health_history',
  /** JSON PendingItem[]: bank alerts waiting for a tap, no message text (D-207). */
  pendingAuto: 'pending_auto',
  /** JSON { start: "YYYY-MM-DD" }: the 7-day challenge with friends (D-200). */
  challenge: 'challenge',
  /** "YYYY-MM" of the month the automatic salary was last recorded for. */
  salaryApplied: 'salary_applied',
  /** JSON ["month", …]: which optional sections Home shows (D-125). */
} as const;
