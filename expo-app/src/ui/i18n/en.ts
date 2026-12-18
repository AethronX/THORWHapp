/** English strings. The `Strings` type comes from this dictionary, so a key missing in Arabic is a compile error. */
import type { FreedomLevelKey } from "../../domain/freedom";
import { EMERGENCY_GOAL_NAMES } from "../../domain/models";
import type { PrincipleKey } from "../../domain/principles";

export const en = {
  appTitle: "Tharwati",
  onbTitle1: "Know where your money goes",
  onbBody1:
    "Record your income and expenses in seconds and see your month at a glance.",
  onbTitle2: "Plan your salary",
  onbBody2:
    "Set a simple monthly budget per category and get a heads-up before you overspend.",
  onbTitle3: "Build your savings habit",
  onbBody3:
    "Set goals with a target date and see exactly how much to save each month.",
  onbPrivacy:
    "Your data stays on this device. No bank login, no account required.",
  next: "Next",
  skip: "Skip",
  getStarted: "Get started",
  setupTitle: "Quick setup",
  setupCurrencyLabel: "Your currency",
  setupIncomeLabel: "Monthly income (optional)",
  setupIncomeHint: "e.g. salary after deductions",
  setupFinish: "Start using Tharwati",
  currencyLockedNote:
    "Amounts are not converted between currencies. To change currency later you will need to reset your data.",
  navHome: "Home",
  navExpenses: "Expenses",
  navGoals: "Goals",
  navSettings: "Settings",
  navProfile: "You",
  navTransactions: "Activity",
  navBudget: "Budget",
  navWealth: "Wealth",
  navMore: "Profile",
  moreAdvanced: "More tools",
  moreAdvancedHide: "Hide tools",
  moreMoney: "Your money",
  moreInsights: "Insights & reviews",
  moreLearn: "Learn",
  moreSettingsHint: "Language, appearance, privacy, backup",
  txIncomeRow: (amount: string) => `Income this month: ${amount}`,
  txIncomeNone: "Record this month's income",
  summaryTitle: "Your summary",
  guideTitle: "How to use",
  guideAll: "All topics",
  profilePages: "Your pages",
  profileHelp: "Help",
  guideTopics: {
    start: "Getting started",
    why: "Where the number comes from",
    analytics: "Insights",
    budgets: "Budgets",
    money: "Money leaks",
    wealth: "Net worth and obligations",
    freedom: "Freedom days",
    persona: "Your money persona",
    principles: "Wealth principles",
    invest: "Investing",
    plan: "Savings calculator",
    ask: "Ask Tharwati",
  },
  guideStart: [
    "Add an expense with the + button: type the amount, pick a category, save.",
    "Or type it the way you say it, like «coffee 500 baisa».",
    "Home shows what you can spend today. Your summary shows the rest of the month.",
    "Budget and goals have their own tabs. Every other page, and the settings, are in «Profile».",
  ],
  income: "Income",
  expenses: "Expenses",
  net: "Left after income and spending",
  netDefinition: "Income minus spending you recorded this month",
  dataNote: "From what you record — not your bank balance.",
  savingsRate: "How much of your income you save",
  notAvailable: "—",
  incomeDuplicate: (amount: string) =>
    `You already logged income with this name and amount (${amount}) this month. Log it again?`,
  incomeDuplicateAdd: "Log it again",
  addIncome: "Log income",
  addBudget: "Set a budget",
  addMenu: "Add",
  addMenuHold: (what: string) => `Hold: ${what}, directly`,
  addMenuClose: "Close",
  monthDetails: "Month details",
  moreCurrencies: "Other currencies",
  budgetsAllOk: (n: number) =>
    n === 1 ? "Your budget is on track." : `All ${n} budgets are on track.`,
  addMenuSmart: "Best right now",
  editIncome: "Edit income",
  manageIncome: "Manage income",
  copyLastMonthIncome: "Use last month's income",
  noIncomeYet: "No income recorded for this month yet.",
  noSpendToday: "Nothing spent today",
  restDayDone: "A no-spend day",
  usualAmount: (amount: string) => `${amount}, as usual`,
  homeIncomeHint:
    "Add your income and we will work out what you can spend each day.",
  newMonthIncome: "New month! Add your salary so we can set up your plan.",
  notifyTitle: "Reminders",
  notifyIntro:
    "A few useful reminders, made on this phone. No amounts or names appear on the lock screen, and nothing is sent anywhere.",
  notifyEnable: "Turn on reminders",
  notifyDenied: "Notifications are off for Tharwati in your phone settings.",
  notifyUnavailable:
    "Reminders need the latest version of the app from the store.",
  notifyKind: {
    commitmentDue: "Upcoming commitment (two days before)",
    payday: "Payday: add your salary",
    weeklyReview: "Weekly review is ready",
    logNudge: "Logging reminder (at your usual time)",
    morning: "Morning plan",
  },
  notifyMorningAt: "Morning reminder time",
  notifyLimits: "At most one reminder a day, never between 10 pm and 8 am.",
  notifyRemindWeekly: "Remind me every week",
  notifyText: {
    commitmentDue: {
      title: "Tharwati",
      body: "Reminder: a payment is coming up. Let’s get ready for it.",
    },
    payday: {
      title: "Tharwati",
      body: "New month! Add your salary so we can set up your plan.",
    },
    weeklyReview: {
      title: "Tharwati",
      body: "Your weekly review is ready. Just two minutes.",
    },
    logNudge: {
      title: "Tharwati",
      body: "Spent anything today? Log it in one tap, or mark “nothing spent”.",
    },
    morning: {
      title: "Tharwati",
      body: "Good morning! Let’s start your day with a clear money plan.",
    },
  },
  budgetsTitle: "Budgets",
  setBudgets: "Set budgets",
  noBudgets:
    "No budgets yet. Set a monthly limit for the categories you want to watch.",
  goalsTitle: "Savings goals",
  noGoalsShort: "No goals yet.",
  insightsTitle: "Heads-up",
  allGood: "No alerts this month. Keep it up!",
  seeAll: "See all",
  prevMonth: "Previous month",
  nextMonth: "Next month",
  insightNoIncome: "You have expenses but no income recorded for this month.",
  insightNegativeCashFlow: (amount: string) =>
    `You are spending ${amount} more than your income this month.`,
  insightOverBudget: (category: string, amount: string) =>
    `${category} is over budget by ${amount}.`,
  insightNearBudget: (category: string, amount: string) =>
    `${category} is close to its limit: ${amount} left.`,
  insightGoalAtRisk: (goal: string, amount: string) =>
    `"${goal}" needs ${amount} a month, more than what is left over this month.`,
  insightGoalOverdue: (goal: string, amount: string) =>
    `"${goal}" passed its target date with ${amount} still to go. Consider a new date.`,
  addExpense: "Log expense",
  editExpense: "Edit expense",
  amount: "Amount",
  category: "Category",
  date: "Date",
  note: "Note",
  noteHint: "Optional",
  save: "Save",
  delete: "Delete",
  cancel: "Cancel",
  back: "Back",
  edit: "Edit",
  deleteExpenseConfirm: "Delete this expense?",
  noExpenses: "No expenses this month",
  noExpensesBody: 'Tap "Add expense" to record your first one.',
  errAmountEmpty: "Enter an amount",
  errAmountInvalid: "Enter a valid number",
  errAmountDecimals: (n: number) => `Use at most ${n} decimal places`,
  errAmountTooLarge: "Amount is too large",
  errAmountPositive: "Amount must be greater than zero",
  errCategoryRequired: "Choose a category",
  errNameEmpty: "Enter a name",
  errGeneric: "Something went wrong. Your data was not changed.",
  errLoad: "Could not open your data.",
  retry: "Retry",
  salaryLabel: "Salary",
  incomeTitle: "Income",
  incomeLabel: "Source",
  incomeLabelHint: "e.g. Salary",
  incomeTotal: "Total income",
  deleteIncomeConfirm: "Delete this income entry?",
  budgetsScreenTitle: "Monthly budgets",
  budgetsScreenHint:
    "The amount you set repeats every month. Leave it empty to set none.",
  monthlyLimit: "Amount set for each month",
  noLimit: "No limit",
  budgetUsage: (spent: string, limit: string) => `${spent} of ${limit}`,
  budLeftCaption: "Left in your budget",
  budOverCaption: "Over your budget by",
  budSpentOf: (spent: string, limit: string) => `Spent ${spent} of ${limit}`,
  budLeftWord: "left",
  budForecast: "Expected by month end",
  budForecastSub: "All spending at today's pace",
  budUpcoming: "Upcoming payments",
  // D-218: budget/spent/left at a glance, a "today" mark on the bar, and a tag only where a limit needs you.
  budStatBudget: "Budget",
  budStatSpent: "Spent",
  budStatLeft: "Left",
  budStatOver: "Over",
  budUsedPct: (pct: string) => `${pct} used`,
  budPaceMark: (pct: string) => `${pct} of the month gone`,
  budNearTag: "Near limit",
  budOverTag: "Over limit",
  budNearCount: (n: number) => `Near limit: ${n}`,
  budOverCount: (n: number) => `Over limit: ${n}`,
  budForecastIncome: (income: string) => `vs income ${income}`,
  budForecastLimit: (limit: string) => `vs budget ${limit}`,
  budPerDay: "Daily allowance from budget",
  budLimits: "Spending limits",
  wealthRange3: "3M",
  wealthRange6: "6M",
  wealthRange12: "1Y",
  wealthRangeAll: "All",
  wealthHistory: "Net worth over time",
  wealthHistoryEmpty: "One figure is kept each month from when you recorded what you own and owe; the chart appears from the second month.",
  anTrend: "Spending trend",
  profMoney: "Your money",
  profTools: "Tools",
  profPrivacy: "Privacy & security",
  profPersonal: "Personalisation",
  profPersonalHint: "Language, appearance, notifications, backup",
  budOverWord: "over",
  overBy: (amount: string) => `Over by ${amount}`,
  addGoal: "Add goal",
  editGoal: "Edit goal",
  goalName: "Goal name",
  goalNameHint: "e.g. Emergency fund, Car, Wedding",
  goalTarget: "Target amount",
  goalTargetDate: "Target date",
  goalAlreadySaved: "Already saved (optional)",
  goalSaved: (saved: string, target: string) => `${saved} of ${target}`,
  // Goal gradient (D-052): what is left to put in, and the closest goal first.
  goalRemaining: (amount: string) => `${amount} left`,
  goalOnTrack: (pace: string) =>
    `On track: you have put in about ${pace} a month lately.`,
  goalBehind: (pace: string, gap: string) =>
    `Lately about ${pace} a month — ${gap} a month short of the date. You could adjust the amount or the date.`,
  goalPaceNoData: "Your pace shows after the goal is a month old.",
  goalNearest: "Closest to done",
  goalRequiredMonthly: (amount: string) =>
    `Save ${amount} a month to reach it on time`,
  goalReached: "Goal reached",
  goalOverdue: "Target date passed",
  goalDue: (date: string) => `By ${date}`,
  monthsLeft: (n: number) =>
    n === 0 ? "Due this month" : n === 1 ? "1 month left" : `${n} months left`,
  addMoney: "Add money",
  withdraw: "Withdraw",
  errWithdrawTooMuch: "You cannot withdraw more than is saved",
  deleteGoalConfirm: "Delete this goal and its history?",
  goalsEmpty: "No savings goals yet",
  goalsEmptyBody:
    'A goal with a date turns "I should save" into a monthly number.',
  planTitle: "Savings calculator",
  calcIntro:
    "See how regular saving adds up, and how a hypothetical return or inflation could change it.",
  calcInitial: "Starting amount",
  calcMonthly: "Monthly saving",
  calcYears: "Years",
  calcRate: "Hypothetical annual return %",
  calcInflation: "Assumed annual inflation %",
  calcContributed: "You put in",
  calcNoReturn: "Saving only (0% return)",
  calcWithReturn: (rate: string) => `With a hypothetical ${rate}% return`,
  calcGrowth: "Hypothetical growth",
  calcRealValue: (rate: string) => `In today's money (${rate}% inflation)`,
  calcDisclaimer:
    "Illustration only — not a forecast, a guarantee, or investment advice. Real returns vary and can be negative. Results are before fees and taxes. Returns are compounded monthly; deposits are at the end of each month.",
  errRateRange: "Enter 0 to 100",
  errInflationRange: "Enter -50 to 100",
  errYearsRange: "Enter 1 to 50 years",
  language: "Language",
  // Where the user lives, separate from what they spend (D-055).
  countryTitle: "Your country",
  countryNote:
    "Decides your weekend and the rhythm your spending is read against. Your currency stays a separate choice.",
  weekendFriSat: "Fri–Sat",
  weekendSatSun: "Sat–Sun",
  homeStyle: "Home layout",
  homeStyleSimple: "Simple",
  homeStyleRich: "Detailed",
  customizeHome: "Customize home",
  customizeHomeHint: "Choose how much you see",
  homeDetailLevel: "Level of detail",
  homePresetMinimal: "Minimal",
  homePresetBalanced: "Balanced",
  homePresetFull: "Full",
  homePresetCustom: "Custom",
  homeSectionsTitle: "Sections shown",
  homeLessDetail: "Less detail",
  homeLessDetailHint: "Hides the small lines under figures",
  homeReset: "Restore default",
  homeSecHeroCards: "Accounts and left-this-month cards",
  homeSecToday: "What you can spend today",
  a11yUp: "up ",
  a11yDown: "down ",
  backupEncrypting: "Encrypting your backup… this can take a few seconds.",
  backupDecrypting: "Unlocking the backup… this can take a few seconds.",
  keyMissingTitle: "Your data is locked on this phone",
  keyMissingBody: "Your records are still here, but the key that opens them is missing. This can happen after restoring the phone from a cloud backup or reinstalling the app.",
  keyMissingFresh: "Start fresh and keep the locked file",
  keyMissingFreshTitle: "Start fresh?",
  keyMissingFreshConfirm: "The locked file is renamed and kept on the phone, not deleted. The app opens empty; you can then restore your latest backup file from Settings.",
  keyMissingNote: "Nothing is deleted. If you have a backup file, restore it after starting fresh.",
  jamTitle: "Jamʿiya (savings group)",
  jamMoreHint: "Your shares, your turn, where you stand",
  jamHint: "A group pays the same share every month and one member takes the whole pot in turn. Add yours to see what you've put in, when your turn comes, and the next share — it also shows in your commitments.",
  jamEmpty: "No savings groups yet",
  jamEmptyBody: "Add a jamʿiya you're part of. It stays on this phone.",
  jamShareLine: (share: string, members: number) => `${share} a month · ${members} members`,
  jamReceived: "You took the pot",
  jamYourTurn: "Your turn",
  jamThisMonth: "This month",
  jamInMonths: (n: number, month: string) => `In ${n} ${n === 1 ? "month" : "months"} · ${month}`,
  jamHeld: "The group holds for you",
  jamOwe: "Left to pay the group",
  jamPaid: (k: number, n: number) => `Paid ${k} of ${n} shares`,
  jamEnds: (month: string) => `Ends ${month}`,
  jamNext: (amount: string, when: string) => `Next share ${amount} · ${when}`,
  jamDone: "Finished — every share is paid.",
  jamEarly: "An early turn works like an interest-free loan: keep paying every month after you take the pot.",
  jamLate: "A late turn works like steady saving: the pot comes when you need it least to spend — plan it.",
  jamRemove: "Stop tracking",
  jamRemoveConfirm: (name: string) => `Stop tracking «${name}»?`,
  jamRemoveBody: "Only this tracker is removed. No expense or balance is touched.",
  jamEditTitle: "Edit savings group",
  jamAdd: "Add a savings group",
  jamName: "Name",
  jamShare: "Monthly share",
  jamMembers: "Members",
  jamTurn: "Your turn (month no.)",
  jamStart: "First month",
  jamPayDay: "Paid on day",
  jamErr: { name: "Give it a name.", members: "From 2 to 36 members.", turn: "Your turn must be between 1 and the number of members." },
  zakTitle: "Zakat calculator",
  zakMoreHint: "An estimate from your own numbers",
  zakHint: "An estimate of zakat on money: 2.5% of what you've held for a full lunar year, when it reaches the nisab. Lines start from your numbers in the app — change any of them.",
  zakDue: "Estimated zakat",
  zakNeedPrice: "Type today's gold price per gram to know the nisab.",
  zakReaches: (base: string) => `Your zakatable money, ${base}, reaches the nisab.`,
  zakBelow: (base: string, nisab: string) => `Your zakatable money, ${base}, is below the nisab (${nisab}): no zakat due.`,
  zakNisab: (nisab: string, grams: number) => `Nisab: ${nisab} (the value of ${grams} g of gold)`,
  zakGoldPrice: "Gold price per gram today",
  zakGoldHint: "The app works offline: check the price at a jeweller or your bank.",
  zakGoldAge: (days: number) => (days === 0 ? "Entered today." : `Entered ${days} ${days === 1 ? "day" : "days"} ago — update it if prices moved.`),
  zakWhat: "What counts",
  zakField: { cashMinor: "Cash and bank accounts", savingsMinor: "Savings and deposits", goldMinor: "Gold and silver kept as savings", investMinor: "Shares, funds and trade goods", receivableMinor: "Money owed to you (expected back)", dueDebtsMinor: "Debts and bills due now (deducted)" },
  zakPrefilled: "Filled from your accounts and assets. Money spent on needs during the year is not counted.",
  zakNote: "This is an estimate, not a fatwa. Scholars differ on jewellery worn and on deducting debts; ask a trusted authority (in Oman, the Ministry of Awqaf and Religious Affairs) for your case.",
  splitTitle: "Split with friends",
  splitMoreHint: "Trips and outings: who paid, who owes",
  splitHint: "Keep a trip's or an outing's costs on your phone — your friends don't need the app. Add each cost, then send everyone a ready summary of who pays whom.",
  splitEmpty: "No groups yet",
  splitEmptyBody: "Start one for your next trip, dinner or weekend.",
  splitNew: "New group",
  splitName: "Group name",
  splitFriends: "Friends' names",
  splitFriendsHint: "Separate names with commas — you're added automatically.",
  splitErr: { name: "Give the group a name.", friends: "Add at least one friend.", title: "What was it for?", among: "Pick who shares it." },
  splitCreate: "Create group",
  splitMe: "Me",
  splitMembers: (n: number) => `${n} people`,
  splitTotal: "Total spent",
  splitMyShare: "Your share",
  splitOwedYou: (a: string) => `Friends owe you ${a}`,
  splitYouOwe: (a: string) => `You owe ${a}`,
  splitEven: "All settled",
  splitPlan: "Who pays whom",
  splitPlanHint: "The fewest transfers to settle everything.",
  splitPays: (from: string, to: string) => `${from} → ${to}`,
  splitPaid: "Paid",
  splitPaidA11y: (from: string, to: string, a: string) => `Mark ${a} from ${from} to ${to} as paid`,
  splitBalances: "Where everyone stands",
  splitGets: "gets back",
  splitOwes: "owes",
  splitCosts: "Costs",
  splitAddCost: "Add a cost",
  splitCostTitle: "What for",
  splitAmount: "Amount",
  splitPaidBy: "Paid by",
  splitAmong: "Shared by",
  splitTreat: "My treat",
  splitTreatHint: "The payer covers it — nobody owes anything for it.",
  splitEach: (a: string) => `${a} each`,
  splitMine: "Add my share to my spending",
  splitMineHint: "So your budget counts what you really spent.",
  splitCostLine: (who: string, n: number) => `${who} paid · ${n === 0 ? 'a treat' : n === 1 ? 'for one person' : `split ${n} ways`}`,
  splitRemoveCost: "Remove",
  splitRemoveCostConfirm: (t: string) => `Remove “${t}”?`,
  splitRemoveCostBody: "It leaves the group's sums. If you added your share to your spending, that expense stays.",
  splitShare: "Send summary",
  splitDelete: "Delete group",
  splitDeleteConfirm: (n: string) => `Delete “${n}”?`,
  splitDeleteBody: "The group and its costs go. Expenses you added from it stay in your records.",
  splitMsgHead: (g: string) => `${g} — summary`,
  splitMsgTotal: (a: string) => `Total: ${a}`,
  splitMsgLine: (from: string, to: string, a: string) => `• ${from} to ${to}: ${a}`,
  splitMsgIPay: (to: string, a: string) => `• I send ${to}: ${a}`,
  splitMsgPaysMe: (from: string, a: string) => `• ${from} sends me: ${a}`,
  splitMsgEven: "Everything is settled.",
  splitMsgThanks: "Thanks everyone, it was a lovely time 🌷",
  splitNotFound: "This group is no longer here.",
  homeSecSetup: "Getting started steps",
  homeSecQuick: "Quick add",
  homeSecMonth: "Month summary",
  homeSecAccounts: "Your accounts",
  homeSecCategories: "Spending categories",
  homeSecRecent: "Latest records",
  homeSecAttention: "Needs your attention",
  homeSecWeek: "Your week",
  richTagline: "Manage your money, smartly",
  richOfBudget: "of your budget",
  richLastsPayday: "Lasts until next payday:",
  richLastsMonth: "Lasts until month end:",
  richDays: (n: number) => (n === 1 ? "1 day" : `${n} days`),
  richWealth: "Total wealth",
  richTodayShort: "Available today",
  richNoCompare: "No comparison yet",
  richDeficit: "Spent more than you earned",
  accOwed: "You owe",
  loanLeft: "Left to pay",
  loanNext: "Next instalment",
  loanDue: "Due",
  loanToday: "today",
  loanTomorrow: "tomorrow",
  loanInDays: (n: number) => `in ${n} days`,
  richVsLastShort: "vs last month",
  richOfMonthlyIncome: "of monthly income",
  richSeeAll: "See all",
  richOther: "Other",
  richNotifications: "Alerts",
  trendPage: "Trend",
  trendMonths: "Last 6 months",
  trendThisMonth: "This month",
  trendAvgMonth: "Monthly average",
  trendAvgDay: "Daily average",
  trendHigh: "Highest",
  trendLow: "Lowest",
  trendHighDay: "Biggest day",
  trendNoSpendDays: "No-spend days",
  trendNeedsHistory: "The trend shows after two months of records.",
  trendByCategory: "By category",
  trendSources: "Income sources",
  trendByMonth: "Month by month",
  trendAll: "All records",
  trendEditIncome: "Edit income",
  trendOpen: "Opens the chart",
  trendNoIncome: "No income recorded this month.",
  trendLeft: "Left so far",
  trendSoFar: "so far",
  trendPeriodMonth: "Month",
  trendPeriodWeeks: "3M",
  trendPeriodMonths: "6M",
  trendVsPrevMonth: "vs previous month",
  trendVsPrevWeek: "vs previous week",
  trendThatDay: "that day",
  trendNoSpendDay: "No spending that day",
  trendStats: "Stats",
  trendStart: "Period start",
  trendLastPace: "Last month's pace",
  trendAvgLine: "Average",
  trendDaysCount: "Days in period",
  trendHold: "Press and drag on the chart to read any point",
  trendAvgWeek: "Weekly average",
  trendDays: (n: number) => `${n} ${n === 1 ? "day" : "days"}`,
  richSummary: "This month",
  richSpent: "Expenses",
  richIncome: "Income",
  richForecast: "Left at month end",
  richSaved: "Net saved",
  richOfIncome: (pct: string) => `${pct} of income`,
  richCategories: "Spending by category",
  // D-225: refunds and the unified transaction list.
  refundAdd: "Record a refund",
  refundEdit: "Edit refund",
  refundTag: "Refund",
  refundHint: "A refund lowers this category's spending and puts the money back in your account. It is not income.",
  refundedSoFar: (amount: string) => `${amount} refunded`,
  refundOfNote: (name: string) => `Refund: ${name}`,
  refundTooMuch: "That is more than is left to refund on this expense",
  accEditTransfer: "Edit transfer",
  accTransferGone: "This transfer no longer exists.",
  accTransferDeleted: "Transfer deleted",
  accTransferSame: "Pick two different accounts.",
  refundNoExpense: "Refund with no recorded expense",
  refundIsThis: "This is money back (a refund)",
  anReport: "Month report",
  anIncomeVsSpent: "Income vs spending",
  anDiff: "Difference",
  anKeptRate: (pct: string) => `You kept ${pct} of your income this month.`,
  anOverspent: (amt: string) => `You spent ${amt} more than came in this month.`,
  anNoIncomeRate: "Add your income to see your savings rate.",
  anCatCompare: "Categories vs last month",
  anCatSameDays: (n: number) => `First ${n === 1 ? "day" : `${n} days`} of each month, so the comparison is fair.`,
  anCatWholeMonth: "The whole month against the one before.",
  anCatBefore: (amt: string) => `Last month ${amt}`,
  anBudgetPerf: "Budget performance",
  anBudgetCounts: (w: number, n: number, o: number) => `${w} within · ${n} near the limit · ${o} over`,
  anBudgetUsed: (spent: string, limit: string) => `${spent} of ${limit}`,
  // D-226: today, the week, setup, budget guard, quick stats
  todayTitle: "Today's spending",
  todayHow: "How it works",
  // D-228: one label per figure
  todayLeft: "Left for today",
  todayOverBy: "Over today's limit by",
  todayLimit: "Today's limit",
  todaySpentLabel: "Spent today",
  monthSpentLabel: "Month to date",
  todayNoIncome: "Add your income and we'll work out what you can spend each day and each week.",
  weekLeftUntil: (day: string) => `Left until ${day}`,
  weekLimit: "This week's limit",
  weekSpent: "Spent this week",
  weekSpentOf: (spent: string, limit: string) => `Spent ${spent} of the week's ${limit} limit`,
  setupNextStep: "Next step",
  weekOver: "This week's spending has reached the limit. Ease off until the new week starts.",
  setupCardTitle: "Finish setting up",
  setupCount: (done: number, total: number) => `${done} of ${total}`,
  setupIncome: "Add your income",
  setupExpense: "Record your first expense",
  setupBudget: "Set a limit for one category",
  setupAccount: "Add your account (bank or cash)",
  setupHide: "Hide this month",
  budgetBigTitle: "Check the amount",
  budgetBigIncome: (amount: string, income: string) => `The limit ${amount} is more than your whole income this month (${income}). Are you sure?`,
  budgetBigHuge: (amount: string) => `The limit ${amount} is very large. Maybe extra zeros slipped in?`,
  budgetBigSave: "Yes, save it",
  budgetBigFix: "Change the amount",
  statsCount: "Purchases",
  statsPerDay: "Daily average",
  statsBiggest: "Biggest expense",
  txTypeLabel: { expense: "Expenses", income: "Income", transfer: "Transfers", refund: "Refunds" },
  txTypeWord: { expense: "expense", income: "income", transfer: "transfer", refund: "refund" },
  txFilterType: "Transaction type",
  txIncomeNote: "Month's income",
  richTotal: "Total spent",
  richTotalShort: "Total",
  richMonthLeft: "Left this month",
  richAccountsIn: (n: number) => (n === 1 ? "in 1 account" : `in ${n} accounts`),
  richPerDayHint: "per day left",
  richDaysLeft: (n: number) => (n === 1 ? "1 day left" : `${n} days left`),
  richDetails: "Details",
  theme: "Appearance",
  themeSystem: "System",
  themeLight: "Light",
  themeDark: "Dark",
  currency: "Currency",
  categories: "Categories",
  addCategory: "Add category",
  categoriesMoreHint: "Add a category or change any category's icon",
  rename: "Rename",
  categoryIcon: "Icon",
  categoryIconAll: "All icons",
  categoryIconHide: "Hide",
  categoryEmoji: "Or pick an emoji from your keyboard",
  categoryEmojiNone: "No icon matches that emoji; pick from the grid",
  categoryName: "Category name",
  categoryArchivedNote:
    "Category has expenses, so it was hidden instead of deleted.",
  deleteCategoryConfirm: "Delete this category?",
  privacy: "Privacy & data",
  privacyBody:
    "Tharwati v1 stores everything only on this device. The app sends nothing anywhere, has no ads and no tracking. Uninstalling the app removes the data.",
  deleteAllData: "Delete all my data",
  deleteAllConfirmTitle: "Delete everything?",
  deleteAllConfirmBody:
    "This permanently deletes all income, expenses, budgets, goals, assets and obligations on this device. It cannot be undone.",
  deleteAllConfirmAction: "Delete permanently",
  about: "About",
  aboutBody:
    "Tharwati helps you plan and track your money. It does not provide investment, tax or legal advice.",
  version: (v: string) => `Version ${v}`,
  // --- questionnaire & plan ---
  quizProgress: (n: number, total: number) => `Question ${n} of ${total}`,
  quizSkipAll: "Skip questions",
  quizBack: "Back",
  qWho: "What best describes you?",
  segStudent: "A student",
  segEmployee: "An employee",
  segSelf: "Self-employed (business or freelance)",
  segRetired: "Retired",
  segHomemaker: "A homemaker",
  segSeeking: "Looking for work",
  qLiving: "Where do you live?",
  livingFamily: "With my family",
  livingRent: "Rented home or room",
  livingDorm: "University housing",
  qOwe: "Do you have debts or instalments?",
  oweNone: "No",
  oweSome: "Yes, regular instalments",
  oweHeavy: "Yes, and they weigh on me",
  qDependents: "Does anyone depend on you financially?",
  depNo: "No",
  depYes: "Yes (family or children)",
  qBuffer: "If your income stopped, how long would your savings last?",
  bufNone: "Under a month",
  bufShort: "1 to 3 months",
  bufSolid: "More than 3 months",
  qPaydayAllowance: "Which day of the month does your allowance arrive?",
  autoSalaryToggle: "Record my salary automatically each month",
  autoSalaryHint: (day: number) =>
    `Your salary arrives on day ${day}; I add it that day every month so you never have to.`,
  autoSalaryTitle: "Automatic salary",
  accType: "Type",
  nwUp: (amount: string, since: string) =>
    `Your net worth is up ${amount} since ${since}`,
  nwDown: (amount: string, since: string) =>
    `Your net worth is down ${amount} since ${since}`,
  nwSame: (since: string) => `Your net worth is unchanged since ${since}`,
  /** The tab's short name (D-217): one word fits the bar in every language. */
  allAccounts: "All accounts",
  navAccounts: "Accounts",
  accDone: "Done",
  accTitle: "Your accounts",
  accHint:
    "Where your money sits: cash, bank, savings. A balance is the opening balance you typed plus what you recorded since. It is not read from your bank.",
  accEmpty:
    "Add your first account to see where your money is. Everything you recorded before counts on it.",
  accAdd: "Add an account",
  accName: "Account name",
  accKind_cash: "Cash",
  accKind_bank: "Bank",
  accKind_savings: "Savings",
  accKind_card: "Credit card",
  accKind_other: "Other",
  accOpening: "Balance now",
  accOpeningCard: "Amount you owe now",
  accTotal: "Net across all accounts",
  accDefault: "gets anything without an account",
  accHide: "Hide",
  accHideConfirm:
    "Hide this account? What you recorded on it moves to the first account.",
  accTransfer: "Move money between accounts",
  accTransferNote:
    "A transfer is not spending and not income; it only moves money from one account to another.",
  accFrom: "From",
  accTo: "To",
  accRecent: "Recent transfers",
  accMoved: (from: string, to: string) => `${from} to ${to}`,
  accPaidFrom: "Paid from which account?",
  fixedTitle: "Fixed payments",
  fixedHint:
    "Rent, an instalment, a subscription: recorded by itself every month on its day. It starts from the next occurrence; the past is never back-filled.",
  fixedAdd: "Add a fixed payment",
  fixedDay: "Day of the month",
  fixedEveryMonth: (amount: string, day: number) =>
    `${amount} · day ${day} of every month`,
  fixedEmpty:
    "No fixed payments yet. Add your rent or instalment once and forget it.",
  fixedStop: "Stop",
  fixedStopConfirm: "Stop this fixed payment? What it already recorded stays.",
  fixedLast: "Last day of the month",
  autoSalaryLine: (amount: string, day: number) =>
    `${amount} · day ${day} of every month`,
  milestoneTitle: (n: number) => `${n}-day streak!`,
  milestoneBody:
    "A small habit builds money awareness. Share it and encourage a friend to start.",
  milestoneShare: "Share my progress",
  celebrateContinue: "Continue",
  challengeTitle: "7-day challenge",
  challengeInvite: "Challenge a friend: who logs 7 days in a row?",
  challengeHow: "Each of you logs your spending on your own phone for 7 days, or taps «Nothing spent». Most days wins. No amount is ever sent: the code only holds the start date.",
  challengeStart: "Start a new challenge",
  challengeJoinLabel: "Got a code from a friend?",
  challengeJoin: "Join",
  challengeInvalid: "That code doesn't look right. It's 4 digits, like 1112.",
  challengeEnded: "That challenge has ended. Start a new one and send your code.",
  challengeCode: "Challenge code",
  challengeScore: (score: number) => `${score} of 7`,
  challengeDay: (n: number) => (n === 0 ? "Starts tomorrow" : `Day ${n} of 7`),
  challengeSendInvite: "Invite friends",
  challengeShareScore: "Share my score",
  challengeLeave: "Leave the challenge",
  challengeNew: "New challenge",
  challengeDonePerfect: "7 of 7! A perfect week.",
  challengeDone: (score: number) => `Challenge over: ${score} of 7`,
  challengeInviteText: (code: string) => `I challenge you on Tharwati 💪 Who can log their spending 7 days in a row? Get the app and enter challenge code: ${code}`,
  challengeScoreText: (score: number, code: string) => `I've logged ${score} of 7 days in the Tharwati challenge. How many have you? Code: ${code}`,
  challengeFinalText: (score: number) => `I finished the Tharwati 7-day challenge with ${score} of 7. Can you beat me?`,
  challengeRow: (score: number, day: number) => `Challenge: ${score} of 7 · day ${day}`,
  recordBeat: (best: number, left: number) => `Your record: ${best} days. ${left} more to break it`,
  recordOn: "You're on your record streak!",
  celebrateHeadline: "Well done!",
  celebrateNext: (t: number) => `Next step: ${t} days`,
  celebrateTop: "The top of the ladder. A full year of knowing where your money goes.",
  milestoneShareText: (n: number) =>
    `I've logged ${n} days in a row in Tharwati, the app that understands your money situation, works offline and keeps your data on your phone. Try it!`,
  qGoal: "What matters most to you right now?",
  goalEmergency: "Build an emergency fund",
  goalControl: "Get my spending under control",
  goalDebt: "Pay off my debts",
  goalPurchase: "Save for something specific",
  goalTrack: "Just keep track of my money",
  qIncome: "How does your income arrive?",
  incomeSalary: "Fixed monthly salary",
  incomeIrregular: "Irregular income",
  incomeAllowance: "Allowance or stipend (student)",
  incomeNone: "No income right now",
  qPayday: "Which day of the month is your salary paid?",
  paydayHint:
    "Used to show how much you can spend per day until the next payday.",
  paydayNotSure: "It varies",
  qFocus: "Where does your money slip away without you noticing?",
  notSure: "Not sure",
  qHabit: "How would you describe your saving habit?",
  habitRarely: "I rarely save",
  habitSometimes: "I save sometimes",
  habitRegularly: "I save every month",
  understoodTitle: (who: string) => `Got it: ${who}`,
  understoodHome: "For your situation",
  understoodNowWhat: "First thing I suggest",
  segName: {
    student: "a student",
    employee: "an employee",
    selfEmployed: "self-employed",
    retired: "retired",
    homemaker: "a homemaker",
    seeking: "looking for work",
    any: "you",
  },
  understand: {
    student: {
      intro:
        "Your income is limited and every riyal counts. I will keep things simple and focus on the small spends that add up.",
      points: [
        "Quick shortcuts for what you spend on most",
        "A monthly cap on what slips away",
        "Saving at your own pace, no pressure",
      ],
      tip: "Next week, log every small spend and you will see where your allowance goes.",
    },
    employee: {
      intro:
        "You have a fixed salary, so I can work out what you can spend each day until the next one and order your priorities.",
      points: [
        "What you can spend today until payday",
        "An emergency fund sized to your commitments",
        "A heads-up before any instalment",
      ],
      tip: "Set the emergency fund aside the day your salary lands, before spending.",
    },
    selfEmployed: {
      intro:
        "Your income swings, so a bigger reserve for the lean months matters more than a fixed salary.",
      points: [
        "A larger-than-usual reserve",
        "Spending compared with your average income, not one month",
        "Keep personal and business spending apart",
      ],
      tip: "In a strong month, set a fixed share aside before you spend.",
    },
    retired: {
      intro:
        "Your pension is steady and your costs are known, so I focus on stability and warn you about overspending.",
      points: [
        "What you can spend until the next pension",
        "Health and recurring commitments in view",
        "Calm: no saving pressure",
      ],
      tip: "Review your recurring commitments: a small monthly amount grows over a year.",
    },
    homemaker: {
      intro:
        "You run the household budget, so I organise spending by family needs and show where everything goes.",
      points: [
        "The household budget at a glance",
        "Family spending by category",
        "A warning before an allowance runs out",
      ],
      tip: "Set a monthly cap for food and home and follow it from Home.",
    },
    seeking: {
      intro:
        "Right now the aim is to protect what you have. No saving pressure; I focus on stretching how long it lasts.",
      points: [
        "No saving goal for now",
        "Cutting non-essential spending",
        "A gauge of how long your funds last",
      ],
      tip: "Log only your essential spending for two weeks and we will see how long it lasts.",
    },
    any: {
      intro: "We start simple and learn from you over time.",
      points: [
        "Track your spending",
        "A simple saving plan",
        "Tips from your own numbers",
      ],
      tip: "Log your first expense now.",
    },
  },
  planTitle2: "Your personal plan",
  planIntro: "Built from your answers. You can change everything later.",
  planSaving: (amount: string, pct: string) =>
    `Save ${amount} a month (${pct} of your income)`,
  planGoalEmergency: (amount: string) =>
    `Goal: an emergency fund of ${amount} within 12 months`,
  planGoalPurchase: (amount: string) =>
    `Goal: ${amount} within 6 months for something you want`,
  planBudget: (cat: string, amount: string) =>
    `Monthly limit for "${cat}": ${amount}`,
  planRuleNote:
    "General rules of thumb (such as 50/30/20), not financial advice.",
  planNoIncomeNote: "Add your income to see suggested amounts.",
  planStart: "Start with my plan",
  emergencyGoalName: EMERGENCY_GOAL_NAMES.en as string,
  purchaseGoalName: "My goal",
  yourPlan: "My plan & answers",
  // --- analytics ---
  navAnalytics: "Insights",
  analyticsTitle: "Insights",
  // Analytics is grouped by the question it answers, not by widget (D-053).
  secThisMonth: "Your month so far",
  secHealth: "Your financial health",
  secPatterns: "Your patterns",
  secCompare: "Compared with before",
  analyticsEmpty: "Add income and expenses to see your insights.",
  healthTitle: "Financial health",
  healthOutOf: (score: number) => `${score} of 100`,
  gradeExcellent: "Excellent",
  gradeGood: "Good",
  gradeFair: "Fair",
  gradeNeedsWork: "Needs attention",
  compSavings: "How much of your income you save",
  compBudgets: "Staying within budgets",
  compCushion: "Emergency fund",
  compTracking: "Tracking",
  tipSavings: "Next step: aim to keep 20% of your income each month.",
  tipBudgets:
    "Next step: set limits for your largest categories and stay within them.",
  tipCushion:
    "Next step: build an emergency fund worth 3–6 months of spending.",
  tipTracking: "Next step: record this month’s income and expenses.",
  healthNote:
    "A planning aid computed from your own data — not a credit score.",
  healthNoData: "Not enough data this month to judge yet. Record your income and spending to see it.",
  healthPartMissing: "Not counted: no data yet",
  healthMissingNote: "Parts without data are left out of the score — they never count against you.",
  healthSince: (delta: number, month: string) => `${delta > 0 ? "+" : delta < 0 ? "−" : "±"}${Math.abs(delta)} since ${month}`,
  healthWhy: (part: string, delta: number) => `Biggest reason: ${part} (${delta > 0 ? "+" : "−"}${Math.abs(delta)})`,
  safeTitle: "You can spend per day",
  // Tharwati+ (domain/plus.ts). Honest paywall: only features that exist, no countdowns, cancel from the store.
  plusTitle: "Tharwati+",
  plusPitch:
    "Keep an independent app alive: no ads, no tracking, your data stays on your phone.",
  plusGetTitle: "What Plus adds",
  plusFeatMoney: "Every money leak, itemised, with its yearly cost",
  plusFeatLedger: "Investments ledger without a limit on holdings",
  plusFreeTitle: "Free forever",
  plusFree:
    'Recording expenses and income, budgets, goals, "available today" and why, export and backup, app lock and privacy.',
  plusAnnual: "Yearly",
  plusMonthly: "Monthly",
  plusPriceFromStore: "Price shown by the store",
  plusBuy: "Subscribe",
  plusRestore: "Restore purchase",
  plusUnavailable:
    "Subscriptions are not available in this version yet. Nothing will be charged.",
  plusRestoreNone: "No purchase found for this account.",
  plusActive: "You have Tharwati+. Thank you for supporting it.",
  plusTerms:
    "Renews automatically; cancel any time from your store account settings. No free-trial tricks, no hidden fees.",
  plusMoreLeaks: (n: number, amount: string) =>
    `${n} more repeats worth ${amount} a year`,
  plusUnlock: "See them with Tharwati+",
  plusLedgerLimit:
    "The free ledger keeps one holding. Add more with Tharwati+.",
  // Money leaks (تسريبات المال): small repeats priced over a year, from the user's own data.
  moneyTitle: "Money leaks",
  moneyHeadline:
    "a year leaves in small things that repeat — at most, if nothing changes.",
  moneyIntro:
    "Your own recorded spending at your current rate, × 12. You decide what stays.",
  moneySub: "Monthly subscription",
  moneyHabit: (n: number) => `${n} purchases in 30 days`,
  moneySubSeen: (n: number) => `Seen in ${n} months`,
  moneyMath: (monthly: string, annual: string) =>
    `${monthly} a month · ${annual} a year`,
  moneyHowBody:
    "For each item: what you spend on it in an average month × 12. The figure above is the sum of the items, and it moves if your rate does.",
  moneyHalf: (amount: string) =>
    `Cut it by half and ${amount} a year stays with you.`,
  moneyGoal: "Make it a goal",
  moneyGoalName: (label: string) => `Saved from ${label}`,
  moneyLimit: "Set a limit",
  moneyEmptyTitle: "Nothing repeats yet",
  moneyEmptyBody:
    'Add a short note to your expenses (e.g. "coffee"). Anything bought 4 times in 30 days, or paid two months running, shows up here.',
  moneyNote:
    "Not a forecast or a promise: if your rate changes, so does the figure. Bills such as rent and electricity are not counted.",
  moneyData: (n: number) => `Based on ${n} recorded expenses`,
  moneyEntry: (amount: string) => `Up to ${amount} a year in small repeats`,
  moneyEntryNone: "Shows what repeats once your expenses have notes",
  // «Your freedom days» (domain/freedom.ts, D-074): the runway in days and the ladder to financial freedom.
  freedomTitle: "Your freedom days",
  freedomDays: (n: number) => (n === 1 ? "1 day" : `${n} days`),
  freedomLead: (days: string) =>
    `If your income stopped today, the money you can reach quickly would cover your essential costs for about ${days}.`,
  freedomZero: "Every amount you save starts the count. Begin with one week.",
  freedomNeedsData:
    "Record your expenses for two months and this number appears: how long your savings would carry you if your income stopped.",
  freedomLadder: "The freedom ladder",
  freedomLevel: {
    week: "A week of calm",
    month: "A month of calm",
    shield: "Emergency shield",
    calm: "Peace of mind",
    year: "A year of freedom",
  } as Record<FreedomLevelKey, string>,
  freedomSpan: {
    week: "7 days",
    month: "1 month",
    shield: "3 months",
    calm: "6 months",
    year: "1 year",
  } as Record<FreedomLevelKey, string>,
  freedomAboutYears: (y: string) => `That is about ${y} years`,
  freedomReached: "Reached",
  freedomGap: (amount: string) => `${amount} to go`,
  freedomEta: (months: string) => `about ${months} at your pace`,
  freedomPaceActual: (amount: string) =>
    `Your pace: ${amount} a month is left over on average.`,
  freedomPacePlan: (amount: string) => `At your plan's ${amount} a month.`,
  freedomAllReached: "A whole year covered. Next: the summit.",
  freedomIrregular: "Your income is irregular, so aim for at least 6 months.",
  freedomLevers: "How the number grows",
  freedomLeverSave: (amount: string) =>
    `Every ${amount} you save adds one day.`,
  freedomLeverLeaks: (amount: string, days: string) =>
    `Your money leaks (${amount} a year) are worth ${days} of freedom.`,
  freedomLeverEssential:
    "Every cut to essential costs counts twice: you need less, and more is left over.",
  freedomSummit: "The summit: financial freedom",
  freedomSummitLead: (target: string) =>
    `Wealth that works for you of about ${target}: 25 times a year of your spending.`,
  freedomSummitHave: (have: string, pct: string) =>
    `Working for you now: ${have} (${pct})`,
  freedomSummitRule:
    'The "rule of 25" is a common rule of thumb for learning, not investment advice. It counts savings, investments and gold, minus debts; not your home or car.',
  freedomSummitNeedsData: "Two complete months of spending show your summit.",
  freedomLearn: "Learn the investing basics",
  freedomShare: "Share my progress",
  freedomShareNote:
    "Only the stage and the number of days are shared, never an amount.",
  freedomShareText: (level: string, days: string) =>
    `I've reached "${level}" in Tharwati: ${days} of financial freedom. What's your number?`,
  freedomHow:
    "How it is worked out: your quick-access savings (goals, or cash and bank, whichever is larger) ÷ your average essential spending in recent months. Only what you record in Tharwati.",
  freedomFirst: "First step: one week",
  // The weekly review (domain/weeklyReview.ts, D-075): two calm minutes when the weekend starts.
  reviewTitle: "Weekly review",
  reviewReady: "Your weekly review is ready",
  reviewReadyBody:
    "Two minutes: your week, your freedom days, and what is due next.",
  reviewStart: "Start",
  reviewStreak: (n: number) =>
    n === 1 ? "1 week in a row" : `${n} weeks in a row`,
  reviewSpent: (count: string) => `spent in the last 7 days (${count})`,
  reviewUnder: (amount: string) => `${amount} less than your usual week`,
  reviewOver: (amount: string) => `${amount} more than your usual week`,
  reviewUsual: "Close to your usual week",
  reviewVsLastWeek: (direction: "down" | "up" | "same", pct: string) =>
    direction === "down"
      ? `Your spending fell ${pct} from last week.`
      : direction === "up"
        ? `Your spending rose ${pct} from last week.`
        : "About the same as last week.",
  reviewBudgetsTitle: "Your budgets",
  reviewBudgetsLine: (within: number, total: number) =>
    `${within} of ${total} within their limit this month`,
  reviewSavingsTitle: "Your savings",
  reviewSavingsLine: (saved: string, target: string, pct: string) =>
    `${saved} of ${target} (${pct}) in your goals`,
  reviewSavingsAdded: "You added to your goals this week. Well done!",
  reviewTipTitle: "One idea for next week",
  reviewTipOver: (cat: string) =>
    `Ease off «${cat}» for the rest of the month to get back within its limit.`,
  reviewTipNear: (cat: string) =>
    `«${cat}» is close to its limit. Keep an eye on it next week.`,
  reviewTipSetLimit: (cat: string) =>
    `Most of your week went on «${cat}». Want to set a monthly limit for it?`,
  reviewNoUsual:
    "After two weeks of records, it is compared with your usual week.",
  reviewTop: (cat: string, amount: string) => `Most of it: ${cat} (${amount})`,
  reviewFreedomUp: (days: string) => `Up ${days} since your last review.`,
  reviewFreedomDown: (days: string) =>
    `Down ${days} since your last review. Heavy weeks happen; the direction is what counts.`,
  reviewFreedomSame: "The same as at your last review.",
  reviewFreedomFirst: "At your next review you will see how it moved.",
  reviewSaved: (amount: string, days: string) =>
    `You spent ${amount} less than usual. Move it to a goal and it adds ${days} of freedom.`,
  reviewToGoals: "Go to goals",
  summaryMore: "All details",
  summaryLess: "Less",
  reviewFull: "Full report",
  reviewFullHide: "Hide the report",
  reviewNext: "The next 7 days",
  reviewNothingDue: "Nothing known is due in the next 7 days.",
  reviewDone: "Review done",
  // Ask Tharwati (domain/ask.ts, state/assistant.ts): answered on the device from the user's own records.
  // D-207 — the automatic-logging inbox
  autoTitle: "Automatic logging",
  autoMoreHint: "Turn bank messages into expenses in one tap",
  autoIntro: "Paste a bank message, or let an iPhone Shortcut send it. It is read on your phone only and waits here for your confirmation. Nothing is recorded without your tap.",
  autoPrivacy: "We do not keep the message text, only the amount and the shop.",
  autoInputHint: "Paste the bank message here",
  autoAdd: "Add for review",
  autoPendingTitle: "Waiting for your review",
  autoHomeRow: (n: number) => (n === 1 ? "1 message waiting for review" : `${n} messages waiting for review`),
  autoEmpty: "Nothing is waiting.",
  autoSaveIn: (category: string) => `Record in “${category}”`,
  autoPickCategory: "Pick the category and it is saved",
  autoIgnore: "Ignore",
  autoAdded: "Added for review.",
  autoDuplicate: "We already have this message.",
  autoCredit: "This is a deposit (salary or refund), so it is not recorded as spending.",
  autoUnknown: "We could not find a clear expense in this message, so we did not guess an amount.",
  autoForeign: (amount: string) => `The amount is in another currency (${amount}). We do not convert currencies; enter what it cost you from «Quick log».`,
  autoKind: { purchase: "Purchase", withdrawal: "Cash withdrawal", transfer: "Transfer" },
  autoNoMerchant: "Shop not named",
  autoCard: (last4: string) => `Card ${last4}`,
  autoShortcutTitle: "On iPhone: let it send itself",
  autoShortcutSteps: [
    "Open the Shortcuts app, then Automation, then New Personal Automation, then Message.",
    "Pick your bank's sender name and turn on “Run Immediately”.",
    "Add the action “Open URLs”, type tharwati://auto?text= in it, then add the variable “Message Content” after it.",
  ],
  autoShareLink: "Copy the shortcut link",
  autoShortcutNote: "The shortcut opens Tharwati each time your bank sends a message. We have not tested every iOS version, so try it with one message first.",
  // D-208 — Commitments: what is due, in one place
  commitTitle: "Commitments",
  commitMoreHint: "Instalments, bills and subscriptions on one page",
  commitTotal: "Due from you in the next 30 days",
  commitShare: (pct: number) => `About ${pct}% of this month's income`,
  commitWeek: "Within 7 days",
  commitLater: "After that",
  commitEmpty: "Nothing due soon. Add an instalment under Net worth, or log a bill for two months and we will learn it.",
  commitDebt: "Instalment",
  commitBill: "Bill or subscription",
  commitToday: "Today",
  commitIn: (n: number) => (n === 1 ? "Tomorrow" : `In ${n} days`),
  commitOverdue: "Overdue",
  commitPaid: "Paid this month",
  commitLate: (n: number) => (n === 1 ? "1 day late" : `${n} days late`),
  commitManage: "Fixed expenses",
  commitDebts: "Loans and instalments",
  askTitle: "Ask Tharwati",
  askIntro:
    "Ask about your money in your own words. Answers are worked out on this phone from your own records; nothing is sent anywhere.",
  askLabel: "Your question",
  askPlaceholder: "e.g. How much did I spend on coffee this month?",
  askSend: "Ask",
  askTry: "Try",
  askHow: "How I worked it out",
  askEntry: (q: string) => `Try: “${q}”`,
  askPeriod: {
    today: "today",
    yesterday: "yesterday",
    week: "in the last 7 days",
    month: "this month",
    lastMonth: "last month",
  } as Record<"today" | "yesterday" | "week" | "month" | "lastMonth", string>,
  askSpentAll: (period: string, amount: string) =>
    `You spent ${amount} ${period}`,
  askSpentOn: (what: string, period: string, amount: string) =>
    `You spent ${amount} on ${what} ${period}`,
  askSpentNoneAll: (period: string) => `Nothing recorded ${period}`,
  askSpentNoneOn: (what: string, period: string) =>
    `Nothing recorded for ${what} ${period}`,
  askNotFound: (phrase: string) =>
    `I found nothing noted “${phrase}”, and it doesn't name a category.`,
  askViaCategory: (phrase: string, cat: string) =>
    `Nothing is noted “${phrase}”, so this is the whole “${cat}” category.`,
  askByNote: (label: string) =>
    `Counted every expense whose note has “${label}”.`,
  askByCategory: (cat: string) => `Everything in “${cat}”.`,
  askCount: (n: number) => `${n} ${n === 1 ? "expense" : "expenses"}.`,
  askCountAvg: (n: number, avg: string) =>
    `${n} ${n === 1 ? "expense" : "expenses"}, about ${avg} a day.`,
  askBiggest: (amount: string, what: string, date: string) =>
    `Largest: ${amount}${what ? ` (${what})` : ""} on ${date}.`,
  askAffordYes: "Yes, you can.",
  askAffordFromSaving: "Only by dipping into your savings plan.",
  askAffordNo: "Better to wait.",
  askAffordFigure: "a day after it",
  askAffordAfter: (perDay: string, days: number, before: string) =>
    `After it you'd have ${perDay} a day for ${days} ${days === 1 ? "day" : "days"}, instead of ${before}.`,
  askAffordLeft: (left: string, payday: boolean) =>
    `Free to spend until ${payday ? "payday" : "month end"}: ${left}, after instalments due and your savings plan.`,
  askAffordOver: (over: string) => `It is ${over} more than what's free.`,
  askAffordBudgetLeft: (cat: string, left: string) =>
    `“${cat}” budget: ${left} left after it.`,
  askAffordBudgetOver: (cat: string, over: string) =>
    `It takes “${cat}” over its budget by ${over}.`,
  askTodayHead: "Free to spend today",
  askTodaySpent: (spent: string, rest: string) =>
    `Spent today: ${spent}. Left for today: ${rest}.`,
  askTodayOver: (spent: string, over: string) =>
    `Spent today: ${spent}, ${over} over today's amount.`,
  askTodayDays: (days: number, payday: boolean) =>
    `What's left of your income, spread over ${days} ${days === 1 ? "day" : "days"} until ${payday ? "payday" : "month end"}.`,
  askNeedIncome: "I need this month's income to answer that.",
  askTopHead: (period: string, cat: string) =>
    `Most of your spending ${period} went on ${cat}`,
  askTopFigure: "of the total",
  askLine: (name: string, amount: string, pct: string) =>
    `${name}: ${amount} (${pct})`,
  askTotal: (period: string, amount: string) => `Total ${period}: ${amount}.`,
  askOpenAnalytics: "Open analytics",
  askCompareMore: (diff: string, what: string | null) =>
    `You spent ${diff} more than last month${what ? ` on ${what}` : ""}`,
  askCompareLess: (diff: string, what: string | null) =>
    `You spent ${diff} less than last month${what ? ` on ${what}` : ""}`,
  askCompareSame: (what: string | null) =>
    `About the same as last month${what ? ` on ${what}` : ""}`,
  askCompareNow: (day: number, amount: string) =>
    `Days 1–${day} this month: ${amount}.`,
  askComparePrev: (amount: string) => `Same days last month: ${amount}.`,
  askCompareFair:
    "Same number of days on both sides, so the comparison is fair.",
  askCompareNoPrev:
    "Nothing recorded in the same days last month to compare with.",
  askForecastHead: "At your current pace, spending this month will reach about",
  askForecastSoFar: (spent: string, days: number) =>
    `${spent} so far, ${days} ${days === 1 ? "day" : "days"} to go.`,
  askForecastLeft: (amount: string) =>
    `That leaves about ${amount} of your income.`,
  askForecastOver: (amount: string) =>
    `That is ${amount} more than your income.`,
  askForecastHow:
    "Bills and instalments count once; everyday spending is extended at your daily rate to month end.",
  askForecastEarly: (days: number) =>
    `Based on only ${days} ${days === 1 ? "day" : "days"} of the month, so it will move as the month goes on.`,
  askNoSpending: "Nothing recorded this month yet.",
  askBudgetLeft: (cat: string, left: string) =>
    `${left} left in your “${cat}” budget`,
  askBudgetOver: (cat: string, over: string) =>
    `“${cat}” is ${over} over budget`,
  askBudgetLine: (limit: string, spent: string) =>
    `Limit ${limit}, spent ${spent}.`,
  askBudgetsHead: "Your budgets, tightest first",
  askBudgetsLine: (cat: string, spent: string, limit: string) =>
    `${cat}: ${spent} of ${limit}`,
  askNoBudget: (cat: string | null) =>
    cat ? `No budget set for “${cat}”.` : "No budgets set yet.",
  askOpenBudgets: "Budgets",
  askGoalReached: (name: string) => `You've reached “${name}”.`,
  askGoalHead: (name: string) => `Still to save for “${name}”`,
  askGoalNeed: (amount: string, months: number, date: string) =>
    `To make ${date}, put aside ${amount} a month for ${months} ${months === 1 ? "month" : "months"}.`,
  askGoalOverdue: (date: string) => `Its date (${date}) has passed.`,
  askGoalPaceOn: (pace: string) =>
    `Your actual pace: ${pace} a month — on track.`,
  askGoalPaceBehind: (pace: string, gap: string) =>
    `Your actual pace: ${pace} a month — ${gap} short each month.`,
  askGoalSaved: (saved: string, target: string) =>
    `Saved ${saved} of ${target}.`,
  askNoGoal: "No goals yet.",
  askOpenGoals: "Goals",
  askSubsHead: (n: number) =>
    `${n} ${n === 1 ? "payment repeats" : "payments repeat"} every month`,
  askSubsFigure: "a month",
  askSubsLine: (label: string, amount: string, day: number, paid: boolean) =>
    `${label}: ${amount}, around day ${day}${paid ? " · paid this month" : ""}`,
  askSubsNone: "No monthly repeats yet: I need at least two months of records.",
  askSaveHead: (label: string) => `Quickest saving: ${label}`,
  askSaveFigure: "a year in small repeats",
  askSaveLine: (label: string, amount: string) => `${label}: ${amount} a year`,
  askLongRange:
    "For now I look at the last four months only. Ask about today, the last 7 days, this month or last month.",
  askUnknown: "I didn't understand that yet. Try one of these:",
  askQToday: "How much can I spend today?",
  askQSpentOn: (label: string) =>
    `How much did I spend on ${label} this month?`,
  askQAfford: (amount: string) => `Can I afford something for ${amount}?`,
  askQTop: "Where does most of my money go?",
  askQCompare: "Did I spend more than last month?",
  askQForecast: "How much will I spend by month end?",
  askQSave: "How can I save?",
  askQSubs: "What are my subscriptions?",
  askQGoal: (name: string) => `When will I reach ${name}?`,
  askQUpcoming: "What's coming up to pay?",
  askUpcomingHead: (n: number, days: number) =>
    `${n === 1 ? "1 payment" : `${n} payments`} in the next ${days} days`,
  askUpcomingFigure: "in total",
  askUpcomingLine: (
    name: string,
    amount: string,
    when: string,
    expected: boolean,
  ) =>
    `${name}: ${amount} ${when}${expected ? " (expected from your pattern)" : ""}`,
  askUpcomingHow:
    "From your recorded instalments, and payments that repeated monthly over the last 3 months.",
  askUpcomingNone: (days: number) => `Nothing due in the next ${days} days`,
  askUpcomingNoneLine:
    "Only recorded instalments and monthly repeats are counted.",
  askOpenWealth: "Debts & assets",
  inDays: (days: number) =>
    days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`,
  // Looking ahead (D-062): a straight line through the user's own record.
  budgetRunout: (date: string) => `At this pace it runs out on ${date}`,
  budgetWithin: (amount: string) =>
    `At this pace: about ${amount} by month end, within the limit`,
  goalEta: (month: string) => `At your actual pace you reach it in ${month}`,
  goalEtaLate: (month: string) =>
    `At your actual pace you reach it in ${month} — after your date`,
  goalEtaNoPace:
    "Nothing put in over the last 90 days — no arrival date can be read yet",
  glanceExpected: (item: string) => `${item} (expected)`,
  // «For you» (D-063): ordered by what this person cares about, learned on the device.
  feedTitle: "For you",
  feedSub:
    "Ordered by what matters to you. It learns from your taps, on this device only.",
  feedRunout: (cat: string, date: string) =>
    `${cat} budget runs out on ${date} at this pace`,
  feedEta: (name: string, month: string) =>
    `At your pace you reach «${name}» in ${month}`,
  feedEtaLate: (name: string, month: string) =>
    `At your pace you reach «${name}» in ${month} — after your date`,
  feedForecastOver: (amount: string) =>
    `At this pace spending passes income by ${amount} this month`,
  feedForecastLeft: (amount: string) =>
    `At this pace about ${amount} is left at month end`,
  feedLeak: (label: string, amount: string) =>
    `«${label}» costs you ${amount} a year`,
  feedWhy: {
    soon: "Why: it is close",
    interest: "Why: you often open this kind",
    big: "Why: a large share of your income",
    ahead: "Why: a look ahead from your numbers",
  },
  feedLess: "Less like this",
  feedLessLabel: (text: string) => `Less like this: ${text}`,
  feedLearned: (topics: string) => `Learned: you care most about ${topics}`,
  feedTopic: {
    bills: "payments",
    budgets: "budgets",
    goals: "goals",
    spending: "spending",
    saving: "saving",
  },
  feedReset: "Start over",
  // Home v2 (D-064): the overview grid — short values, one glance each.
  homeOverview: "Your money at a glance",
  tileLeaks: (amount: string) => `${amount} a year`,
  tileOf: (good: number, total: number) => `${good} of ${total}`,
  tileDiscover: "Discover",
  tileNeedsData: "Needs data",
  tileUpcoming: (n: number) =>
    n === 0 ? "Nothing due" : n === 1 ? "1 payment" : `${n} payments`,
  tileDue: "Upcoming payments",
  tileTarget3: "Target: 3 months",
  tileInvest: "Ready to invest",
  tileAddWealth: "Add what you own",
  spentIn: (month: string) => `Spent in ${month}`,
  txCount: (n: number) => (n === 1 ? "1 expense" : `${n} expenses`),
  vsLastShort: "vs. last month",
  goalsSaved: "Saved in your goals",
  goalsOf: (target: string) => `of ${target}`,
  goalsCount: (n: number) => (n === 1 ? "1 goal" : `${n} goals`),
  // Behavioural hierarchy (D-051): the hero answers "today", not "this month".
  // "Why this number?" (FINANCIAL_INTEGRITY F-21): every figure traced to its source.
  whyLink: "Why this number?",
  whyTitle: "Why this number?",
  whyIntro:
    "What is left of your income after what you spent, instalments due before payday and your savings plan — divided by the days until payday.",
  whyIncome: "Income this month",
  carriedOver: "Left from last month",
  actWealth: "Net worth",
  actBudgets: "Budgets",
  actGoals: "Goals",
  recentTitle: "Latest",
  carriedShort: "From last month",
  carryEdit: "Edit carried amount",
  carryEditTitle: "Amount carried into this month (leave empty for automatic)",
  carryAuto: "Back to automatic",
  carryManualTag: "Set by you",
  whyTagCarried: "Earlier income minus spending",
  whySpent: "Spent so far",
  whyReserved: (name: string, date: string) => `${name} · due ${date}`,
  whySaving: "Your savings plan",
  whyRemaining: "Left to spend",
  whyDays: (n: number) => `÷ ${n === 1 ? "1 day" : `${n} days`}`,
  whyResult: "Available per day",
  whyTagEntered: "you entered it",
  whyTagRecorded: (n: number) =>
    `recorded · ${n === 1 ? "1 entry" : `${n} entries`}`,
  whyTagOwed: "not paid yet",
  whyTagPlan: "from your plan",
  whyNote:
    "Tharwati does not know your bank balance, and does not assume that what you did not record was not spent. This is arithmetic on what you entered.",
  whyDataLabel: "Data behind it",
  whyDataLow: (n: number) =>
    `Thin: ${n === 1 ? "1 expense" : `${n} expenses`} recorded this month. The more you record, the truer it gets.`,
  whyDataOk: (n: number) => `${n} expenses recorded this month.`,
  whyReviewLabel: "Recomputed",
  whyReview: "with every expense you add, and on payday.",
  todayAvailable: "Available to you today",
  todayBasis:
    "Your recorded income, minus what you have spent and your planned saving.",
  monthLeft: "Left this month",
  monthSpent: "Spent this month",
  streakDays: (n: number) => `${n} days in a row recorded`,
  loopStreakLabel: (n: number): string =>
    n === 1 ? "day in a row" : "days in a row",
  shareCardTagline: {
    track: "I know where my money goes.",
    control: "My spending, in plain sight. My call.",
    emergency: "Building an emergency fund, little by little.",
    debt: "My debt is clear, and I pay it to a plan.",
    purchase: "My goal is clear; I save for it each month.",
  },
  shareCardFoot: "Tharwati · your money, on your phone, offline",
  loopCounted: "Day counted",
  loopOpen: "Record a spend, or say «nothing spent», to count today",
  loopStart: "Start your streak today",
  loopUnder: (a: string) => `You spent ${a} less than your usual today`,
  loopDays: (n: number) => `${n} of the last 7 days counted`,
  loopNext: (l: number, t: number) => `${l} more to reach ${t} days`,
  nothingToday: "Nothing recorded today",
  safeUntilPayday: (n: number) =>
    n === 0
      ? "payday is today"
      : `until payday in ${n === 1 ? "1 day" : `${n} days`}`,
  safeUntilMonthEnd: (n: number) => `for the ${n} days left this month`,
  safeZero:
    "Nothing left to spend safely this cycle — every extra purchase eats into savings.",
  projectionTitle: "Month-end forecast",
  projectionBody: (amount: string) =>
    `At this pace you will spend about ${amount} this month.`,
  vsLastMonth: "Compared with last month",
  samePeriodNote: (day: number) =>
    `Compared with the first ${day} days of last month.`,
  changeUp: (pct: string) => `${pct} more`,
  /** Past +100 % a percentage is noise (5247 % after a quiet start); say it plainly (D-076). */
  changeOverDouble: "More than double",
  changeDown: (pct: string) => `${pct} less`,
  changeSame: "About the same",
  changeNew: "New this month",
  byCategory: "Where your money went",
  analyticsMore: "All insights",
  analyticsLess: "Hide insights",
  trendTitle: "Last 6 months",
  avgSpending: (amount: string) => `Your average monthly spending: ${amount}`,
  dailyAverage: (amount: string) => `Daily average: ${amount}`,
  insightPaceOverIncome: (amount: string) =>
    `At this pace, spending will exceed your income by about ${amount} this month.`,
  otherSlice: "Everything else",
  openPlan: "Savings calculator",
  cat: {
    housing: "Housing",
    food: "Food & groceries",
    transport: "Transport & fuel",
    utilities: "Electricity & water",
    telecom: "Phone & internet",
    health: "Health",
    education: "Education",
    family: "Family & gifts",
    shopping: "Shopping",
    entertainment: "Entertainment",
    debt: "Loan payments",
    other: "Other",
  } as Record<string, string>,
  // Quick add
  quickAdd: "Quick add",
  quickNoteHint: "Note (optional) · e.g. coffee 1.5",
  amountFromText: "Amount read from your text",
  // Bank message → expense (bank-sms.tsx, D-071).
  quickBarTitle: "Log in one tap",
  recordDue: (name: string, amount: string) => `Record ${name} · ${amount}`,
  recordDueWhy: "Monthly, usually around now",
  recordDueHint: "Adds it for today with the same amount and category",
  digitsLabel: "Numbers",
  textSizeTitle: "Text size",
  textSizeNormal: "Normal",
  textSizeLarge: "Large",
  textSizeXLarge: "Larger",
  textSizeHint:
    "Makes all text in the app bigger, on top of your phone's own text size.",
  todayLabel: "Today",
  last7Label: "Last 7 days",
  quickBarAll: "All categories",
  moreCategories: "Other",
  suggestedKeyword: "Suggested",
  suggestedHistory: "From your history",
  today: "Today",
  yesterday: "Yesterday",
  twoDaysAgo: "2 days ago",
  weekAgo: "A week ago",
  goalIn6Months: "In 6 months",
  goalIn1Year: "In 1 year",
  goalIn2Years: "In 2 years",
  goalIn5Years: "In 5 years",
  otherDate: "Other date",
  datePrevMonth: "Previous month",
  dateNextMonth: "Next month",
  keyBack: "Delete last digit",
  keyDecimal: "Decimal point",
  // App lock
  appLock: "App lock",
  showAmounts: "Show amounts",
  hideAmounts: "Hide amounts",
  haptics: "Haptic feedback",
  hapticsHint: "A light tap when you press keys and save.",
  hideAmountsHint:
    "Mask every amount on screen — handy in public. Tap the eye on Home.",
  safeHow: "How is this calculated?",
  safeExplain: (income: string, spent: string, saving: string, days: string) =>
    `(${income} income − ${spent} spent − ${saving} planned saving) ÷ ${days}, rounded down.`,
  appLockHint:
    "Ask for Face ID, fingerprint or the device passcode when opening the app.",
  unlock: "Unlock",
  lockedTitle: "Tharwati is locked",
  lockUnavailable:
    "Set up a screen lock (Face ID, fingerprint or passcode) on this device first.",
  unlockPrompt: "Unlock Tharwati",
  // Smart analytics
  recurringTitle: "Recurring payments",
  recurringTotal: (amount: string) =>
    `About ${amount} a month is already committed`,
  recurringDue: (day: number) => `Usually on day ${day}`,
  recurringPaid: "Paid this month",
  recurringNote:
    "Detected from the last 3 months on this device. Any subscription you no longer use?",
  calendarTitle: "Spending calendar",
  calendarLess: "Less",
  calendarMore: "More",
  calendarNoSpend: (n: number) =>
    n === 0
      ? "No no-spend day yet this month"
      : n === 1
        ? "1 no-spend day so far"
        : `${n} no-spend days so far`,
  calendarNote:
    "Everyday spending — rent and bills are left out so your habits show.",
  calendarDay: (day: number, amount: string) => `Day ${day}: ${amount}`,
  weekdayInsight: (day: string, pct: string) =>
    `You spend the most on ${day}s (${pct} of your everyday spending).`,
  unusualTitle: "Unusual expense",
  unusualBody: (amount: string, category: string, typical: string) =>
    `${amount} in "${category}" is well above your usual ${typical}.`,
  weekdays: [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],
  weekdaysShort: ["S", "M", "T", "W", "T", "F", "S"],
  // Guidance (next step)
  nextStepTitle: "Your next step",
  whyThis: "Why this step?",
  notNow: "Not now",
  moreSteps: (n: number) => (n === 1 ? "1 more step" : `${n} more steps`),
  showLess: "Show less",
  guidanceBasis:
    "Based only on what you recorded in Tharwati. A planning aid, not financial advice.",
  guidanceData: {
    enough: "Data: enough for this step",
    limited:
      "Data: limited — fewer than two months recorded, so treat this as a first read",
  } as Record<"enough" | "limited", string>,
  guidanceReview: (date: string) => `Looked at again on ${date}`,
  gAddIncomeTitle: "Record this month's income",
  gAddIncomeWhy:
    "Without income, Tharwati can't work out your net cash flow or what you can spend per day.",
  gAddIncomeAction: "Log income",
  gOverspendingTitle: (amount: string) =>
    `Your recorded spending is ${amount} above your income`,
  gOverspendingWhy:
    "This compares the income and spending recorded this month. Reviewing your category limits shows where you could cut back.",
  gReviewBudgets: "Review budgets",
  gOverBudgetTitle: (category: string, amount: string) =>
    `"${category}" is ${amount} over its limit`,
  gOverBudgetWhy: (spent: string, limit: string) =>
    `You spent ${spent} against a ${limit} limit this month. Change the limit if it isn't realistic, or ease off for the rest of the month.`,
  gEditLimit: "Edit the amount",
  gGoalAtRiskTitle: (goal: string, amount: string) =>
    `"${goal}" needs ${amount} a month`,
  gGoalAtRiskWhy: (net: string) =>
    `Your recorded net cash flow this month is ${net}, below what is needed to arrive on time. You can move the date or change the amount.`,
  gOpenGoals: "Open goals",
  gRisingTitle: (category: string, pct: string) =>
    `Spending on "${category}" is up ${pct}`,
  gRisingWhy: (day: number, current: string, previous: string, limit: string) =>
    `Days 1–${day}: ${current} this month vs ${previous} in the same days last month. If you like, set a monthly limit — the suggested ${limit} is the higher of last month's total and what you've spent so far.`,
  gSetLimit: (amount: string) => `Set a ${amount} limit`,
  gEmergencyTitle: (amount: string) => `Suggested emergency fund: ${amount}`,
  gEmergencyWhy: (
    monthly: string,
    months: number,
    t3: string,
    t6: string,
    saved: string,
  ) =>
    `Your recorded essential spending (housing, food, transport, bills, health, instalments) averages ${monthly} a month over the last ${months} months. 3 months = ${t3}; 6 months = ${t6}. Liquid savings recorded (goals or cash and bank, whichever is larger): ${saved}. The right size depends on your situation — you can change the target.`,
  gCreateGoal: "Create the goal",
  gSurplusTitle: (amount: string) =>
    `Net cash flow so far this month: ${amount}`,
  gSurplusWhy: (goal: string) =>
    `If this money is really available, you could move part of it to "${goal}". It is calculated only from what you recorded.`,
  gAddToGoal: "Add to a goal",
  // Wealth principles (D-040)
  principlesTitle: "Wealth principles",
  principlesIntro:
    "Well-known ideas from the most popular money books, checked against your own numbers.",
  principlesScore: (good: number, judged: number) =>
    `You apply ${good} of ${judged}`,
  principlesEntry: (good: number, judged: number) =>
    judged === 0
      ? "See how the best-known money books apply to you"
      : `You apply ${good} of ${judged} principles from the best-known money books`,
  principlesDisclaimer:
    "Short summaries in our own words of general ideas from these books. Tharwati is not affiliated with their authors or publishers. A planning aid, not financial or investment advice.",
  principleStatus: {
    good: "Applying it",
    opportunity: "Opportunity",
    needsData: "Needs data",
  } as Record<"good" | "opportunity" | "needsData", string>,
  principleBook: {
    payYourselfFirst: "The Richest Man in Babylon — George S. Clason",
    roomForError: "The Psychology of Money — Morgan Housel",
    measureWealth:
      "The Millionaire Next Door — Thomas J. Stanley & William D. Danko",
    assetsVsLiabilities: "Rich Dad Poor Dad — Robert T. Kiyosaki",
    debtFocus: "The Total Money Makeover — Dave Ramsey",
    consciousSpending: "I Will Teach You to Be Rich — Ramit Sethi",
  } as Record<PrincipleKey, string>,
  principleName: {
    payYourselfFirst: "Pay yourself first",
    roomForError: "Leave room for error",
    measureWealth: "Wealth is what you keep",
    assetsVsLiabilities: "In and out of your pocket",
    debtFocus: "One debt at a time",
    consciousSpending: "Conscious spending",
  } as Record<PrincipleKey, string>,
  principleIdea: {
    payYourselfFirst:
      "Part of every income goes to savings before any spending.",
    roomForError:
      "Savings that absorb surprises, because life rarely follows the plan.",
    measureWealth:
      "What counts is what stays with you, not what you earn or show.",
    assetsVsLiabilities:
      "Know what puts money in your pocket and what takes it out.",
    debtFocus: "Pay debts off one at a time, with full focus.",
    consciousSpending:
      "Spend generously on what you love, and little on what you don’t care about.",
  } as Record<PrincipleKey, string>,
  principleYours: "With your numbers",
  pPayFirst: (rate: string) =>
    `Expected saving this month: ${rate} of your income. The principle: keep at least one tenth (10%).`,
  pPayFirstNoData: "Record your income to check this principle.",
  pRoom: (months: string, liquid: string, monthly: string) =>
    `Your liquid savings (${liquid}) cover ${months} of essential spending (${monthly} a month). Aim: at least 3 months.`,
  pRoomNoData: "Needs at least two months of recorded essential spending.",
  pMeasure: (net: string) =>
    `Your recorded net worth: ${net} — watch it monthly; it measures progress better than income.`,
  pMeasureNoData: "Record what you own and owe to see your net worth.",
  pAssetsGood: "No open obligations taking money out each month.",
  pAssets: (payments: string, share: string | null) =>
    `Obligations take ${payments} a month${share ? ` (${share} of your income)` : ""}. Each one you close gives that money back to you.`,
  pAssetsNoData: "Record your assets and obligations to check this principle.",
  pDebtGood: "No open obligations.",
  pDebtOne: (name: string) =>
    `Put any extra payment on "${name}" until it is closed.`,
  pDebtSame: (name: string) =>
    `Start with "${name}": it is both the smallest balance and the highest rate.`,
  pDebt: (snowball: string, avalanche: string) =>
    `Pay the minimum on all, and put every extra on one. Snowball (motivation): "${snowball}", the smallest balance. Avalanche (least interest): "${avalanche}", the highest rate.`,
  pDebtNoData: "Record your obligations, if any, to check this principle.",
  pConscious: (category: string, share: string) =>
    `"${category}" is your largest optional spending this month (${share} of spending) and has no limit. Decide: is it something you love, or something to cut?`,
  pConsciousGood:
    "Your larger optional spending this month already has a deliberate limit.",
  pConsciousNoData: "No optional spending recorded this month yet.",
  pActGoals: "Goals",
  pActWealth: "Net worth",
  pActIncome: "Record income",
  pActBudgets: "Budgets",
  pActLimit: "Set a limit",
  monthsApprox: (n: number) => (n === 1 ? "1 month" : `${n} months`),
  // Investing (D-041)
  // Home — "where am I" (D-061)
  glanceTitle: "At a glance",
  glanceEmergency: "Emergency fund",
  glanceEmergencyMonths: (months: string) =>
    `${months} of essentials covered (target 3)`,
  glanceEmergencyNoData: "Needs two months of recorded essentials",
  glanceDue: "Coming up",
  glanceDueItem: (name: string, amount: string, days: number) =>
    `${name}: ${amount} ${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}`,
  glanceNoneDue: "No obligation due in the next 10 days",
  glanceNet: "Net worth (recorded)",
  toolsTitle: "Your financial tools",
  /** Separator for spoken lists (screen readers). */
  listSep: ", ",
  undo: "Undo",
  weekTitle: "Your last 7 days",
  weekHint: "Tap a day to see it",
  weekDetail: (day: string, amount: string, n: number) =>
    n === 0
      ? `${day}: no spending`
      : `${day}: ${amount} · ${n === 1 ? "1 entry" : `${n} entries`}`,
  weekAvg: "Avg",
  weekToday: "Today",
  currencySignTitle: "Currency sign",
  currencySignNew: "New official sign",
  currencySignClassic: "Classic abbreviation",
  toastExpenseDeleted: "Expense deleted",
  toastExpenseAdded: (amount: string, category: string) =>
    `Added ${amount}${category ? ` to "${category}"` : ""}`,
  currentMonthOnly: (month: string) =>
    `This screen uses the current month's numbers; you are viewing ${month}.`,
  goToCurrentMonth: "Back to the current month",
  investTitle: "Investing: learning and planning",
  investIntro: "General definitions, and arithmetic on your own assumptions.",
  investEntry: (good: number, total = 5) =>
    `Your financial base: ${good} of ${total}`,
  homeAttention: "Needs your attention",
  homeAttnNear: (category: string, pct: string) =>
    `«${category}» is at ${pct} of its limit`,
  homeNetWorthTitle: "What you own",
  heroSumDef: "Income plus carried over, minus what you spent",
  heroLeft: "Left for you",
  heroSpendable: "Available to spend",
  homeMonthTitle: "This month",
  homeIncome: "Income",
  homeSpent: "Spent",
  homeLeft: "Left",
  homeUpcomingTitle: "Upcoming payments",
  homeNetWorth: "Net worth",
  homeNetWorthSub: (assets: string, debts: string) =>
    `Own ${assets} · Owe ${debts}`,
  investCalcTitle: "Investing calculators",
  investCalcSub:
    "What waiting costs, and the effect of fees, inflation and losses. Your numbers, your assumptions.",
  investCalcOpen: "Open the calculators",
  investSection: { ready: "Readiness", ledger: "My ledger", learn: "Learn" },
  readinessTitle: "Your financial base",
  readyYes:
    "All five are in place: an emergency fund kept in its own goal, no interest-bearing debt, a monthly surplus, and steady spending.",
  readyNo: (good: number, total = 5) => `${good} of ${total} in place`,
  rTitle: {
    emergency: "An emergency fund (3 months)",
    interestDebt: "No interest-bearing obligations",
    surplus: "Something left each month",
    budgetStable: "Steady monthly spending",
    emergencySeparate: "Emergency money kept apart",
  } as Record<
    | "emergency"
    | "interestDebt"
    | "surplus"
    | "budgetStable"
    | "emergencySeparate",
    string
  >,
  rEmergencyGood: (months: string) =>
    `Your liquid savings cover ${months} of essential spending.`,
  rEmergencyGap: (gap: string, months: string) =>
    `You need ${gap} more to cover 3 months of essentials (now ${months}). Investing without an emergency fund can force you to sell at a bad time.`,
  rEmergencyNoData: "Needs at least two months of recorded essential spending.",
  rDebtGood: "No interest-bearing obligations recorded.",
  rDebt: (name: string, rate: string) =>
    `"${name}" costs ${rate}% a year. Paying it off saves exactly that interest; no return anywhere is guaranteed.`,
  rSurplusGood: (amount: string) =>
    `About ${amount} is left this month (forecast).`,
  rSurplusNo:
    "Expected spending equals or exceeds income — start with your budget.",
  rSurplusNoData: "Record your income to check this step.",
  rStableGood: (pct: string) =>
    `Your last months' spending varied by about ${pct}: steady enough to plan around.`,
  rStableNo: (pct: string) =>
    `Your last months' spending varied by about ${pct}. A plan needs a steadier month first — budgets help.`,
  rStableNoData: "Needs at least two complete months of recorded spending.",
  rSeparateGood:
    "Your emergency fund is a goal of its own, apart from money for other plans.",
  rSeparateNo:
    "Give the emergency fund its own goal, so it is never spent on a plan by mistake.",
  rSeparateNoData: "Create your first goal to check this step.",
  holdingsTitle: "What you own, by type",
  holdingsEmpty: "No assets recorded yet.",
  holdingsNote: "Values as you entered them — no live market prices.",
  waitTitle: "What time does to an amount you set aside",
  waitMonthly: "Monthly amount",
  waitRate: "The annual rate YOU assume (%) — not a number we suggest",
  waitYears: "Horizon (years)",
  waitDelay: "If you wait (years)",
  waitNow: (amount: string, paid: string) =>
    `Start now: ${amount} (you paid ${paid})`,
  waitLater: (years: string, amount: string, paid: string) =>
    `Start in ${years}: ${amount} (you paid ${paid})`,
  yearsCount: (n: number) => (n === 1 ? "1 year" : `${n} years`),
  waitDiff: (amount: string) => `Difference between the two starts: ${amount}`,
  waitNote:
    "Arithmetic on YOUR assumption — not a forecast or a promise. Real returns vary and can be negative.",
  waitInvalid:
    "Enter an amount, a return from 0 to 100, a horizon up to 50 years and a wait shorter than the horizon.",
  openCalculator: "Full calculator",
  learnTitle: "What these words mean",
  learnNote:
    "General descriptions; risk and liquidity vary from one product to another.",
  // Concepts and calculators (D-060): education, every assumption shown, never a forecast.
  conceptsTitle: "Six ideas before any investment",
  concepts: [
    {
      key: "riskReturn",
      title: "Risk and return travel together",
      body: "Anything that can earn more can also lose more. A product promising a high return with no risk is the classic sign of fraud, not of a good deal.",
    },
    {
      key: "diversification",
      title: "Diversification",
      body: "Spreading money across different things means one bad outcome hurts less. It lowers risk; it does not remove it.",
    },
    {
      key: "inflation",
      title: "Inflation",
      body: "Prices rise over time, so money that sits still buys less every year. The calculator below shows how much less, on the rate you assume.",
    },
    {
      key: "fees",
      title: "Fees compound too",
      body: "A yearly fee is taken from the whole balance, every year, so its cost grows with time. Small percentages become large amounts.",
    },
    {
      key: "realized",
      title: "Paper change vs realised",
      body: "A value going up or down is a change on paper until you sell. Only a sale turns it into a gain or a loss — that is how your ledger reports it.",
    },
    {
      key: "speculation",
      title: "Investing vs speculating",
      body: "Investing is owning something for its long-term value. Speculating is betting on a short-term price move. The second is closer to a gamble.",
    },
  ] as { key: string; title: string; body: string }[],
  lcTitle: "Learning calculators",
  lcIntro:
    "Arithmetic on the numbers YOU enter. Not a forecast, not a promise.",
  lcKind: { fees: "Fees", inflation: "Inflation", loss: "A fall" } as Record<
    "fees" | "inflation" | "loss",
    string
  >,
  lcMonthly: "Monthly amount",
  lcInitial: "Starting amount",
  lcAmount: "Amount",
  lcReturn: "Yearly return you assume (%)",
  lcFee: "Yearly fee (%)",
  lcInflation: "Yearly inflation you assume (%)",
  lcDrop: "Fall (%)",
  lcYears: "Years",
  lcFeeResult: (without: string, withFee: string, cost: string) =>
    `Without the fee: ${without}. With it: ${withFee}. The fee would cost ${cost}.`,
  lcInflationResult: (today: string, eroded: string) =>
    `It would buy what ${today} buys today — ${eroded} less.`,
  lcLossResult: (after: string, lost: string, recovery: string | null) =>
    `After the fall: ${after} (${lost} less).${recovery == null ? " Nothing would be left to recover." : ` Getting back needs a rise of ${recovery}.`}`,
  lcInvalid:
    "Enter amounts and percentages between 0 and 50, and up to 50 years.",
  learnRisk: "Risk",
  learnLiquidity: "Liquidity",
  level: {
    low: "low",
    lowMid: "low–medium",
    mid: "medium",
    midHigh: "medium–high",
    high: "high",
  } as Record<"low" | "lowMid" | "mid" | "midHigh" | "high", string>,
  learn: [
    {
      key: "deposits",
      title: "Deposits & savings accounts",
      body: "Money held at a bank for a set return or expected profit. Islamic forms exist (e.g. mudaraba or wakala investment deposits).",
      risk: "low",
      liquidity: "midHigh",
    },
    {
      key: "sukuk",
      title: "Sukuk & bonds",
      body: "Financing a government or company for periodic income. Risk depends on the issuer and term. Sukuk are structured to be Sharia-compliant; that is certified by the product’s own Sharia board, not by us.",
      risk: "lowMid",
      liquidity: "mid",
    },
    {
      key: "funds",
      title: "Investment & index funds",
      body: "One basket holding many assets, run by a manager or tracking an index — wide diversification with a small amount. Watch the yearly fees; some are Sharia-compliant.",
      risk: "mid",
      liquidity: "midHigh",
    },
    {
      key: "stocks",
      title: "Stocks",
      body: "A share of a company. Prices swing strongly in the short term; a single stock is high risk. Traded on Muscat Stock Exchange and other markets.",
      risk: "high",
      liquidity: "high",
    },
    {
      key: "gold",
      title: "Gold",
      body: "Has held value in crises, but the price moves and it pays no income. Mind making charges and storage.",
      risk: "mid",
      liquidity: "high",
    },
    {
      key: "property",
      title: "Property",
      body: "Can pay rent, but needs a large amount, is slow to sell and has upkeep and fees.",
      risk: "mid",
      liquidity: "low",
    },
  ] as {
    key: string;
    title: string;
    body: string;
    risk: "low" | "lowMid" | "mid" | "midHigh" | "high";
    liquidity: "low" | "lowMid" | "mid" | "midHigh" | "high";
  }[],
  safetyTitle: "Protect yourself",
  safety: [
    "Check the provider is licensed — in Oman by the Financial Services Authority (which replaced the Capital Market Authority in 2024), or by your country’s regulator.",
    '"High guaranteed returns" is a classic scam sign: every real investment can lose.',
    "Don’t invest money you need in the next few years, or your emergency fund.",
    "Diversify, and understand the fees before you sign.",
    'Never share a verification code or your bank password with any "adviser".',
  ],
  investDisclaimer:
    "Tharwati is not a licensed investment adviser, does not recommend any product, company or platform, and nothing here is a personal recommendation or an assessment of what suits you. Every number here is your own arithmetic on your own assumptions. For personal advice, consult a provider licensed by your country\u2019s regulator.",
  // Investments ledger (D-059)
  ledgerTitle: "My investments ledger",
  ledgerIntro:
    "What you own, as you recorded it. No market prices: a value is the price you last entered, with its date.",
  ledgerEmpty:
    "Nothing recorded yet. Add what you already own — a fund, shares, gold — to see your cost and what changed.",
  ledgerAdd: "Add a holding",
  ledgerTotalsIn: (currency: string) => `In ${currency}`,
  ledgerCost: "Cost",
  ledgerValue: "Value (your price)",
  ledgerTotalCost: "Total cost",
  ledgerPricedCompare: (value: string, cost: string) =>
    `Holdings with a price: value ${value} against their cost ${cost}`,
  ledgerCostNoPrice: "Cost · no price entered",
  ledgerPaperChange: "Gain or loss before selling",
  ledgerRealized: "Gain or loss from selling",
  ledgerDividends: "Dividends received",
  ledgerFees: "Fees",
  ledgerUnpriced: (n: number) =>
    `${n === 1 ? "1 holding has" : `${n} holdings have`} no price entered: its value is unknown, not zero.`,
  ledgerNoMixing:
    "Totals are kept per currency. Adding different currencies would need an exchange rate, a source and a date.",
  holdingName: "Name",
  holdingKindLabel: "Type",
  holdingKind: {
    stock: "Shares",
    fund: "Fund",
    sukuk: "Sukuk / bond",
    gold: "Gold",
    deposit: "Deposit",
    property: "Property",
    other: "Other",
  } as Record<string, string>,
  holdingCurrency: "Its currency",
  holdingQuantity: "Units held",
  holdingAverage: "Average cost per unit",
  holdingPrice: "Price per unit",
  holdingPriceAsOf: (date: string) => `Entered on ${date}. Not a market price.`,
  holdingNoPrice: "No price entered yet.",
  holdingSetPrice: "Update the price",
  holdingDelete: "Delete this holding",
  holdingDeleteConfirm: "Delete this holding and its whole history?",
  txTitle: "Record a transaction",
  txKind: {
    buy: "Buy",
    sell: "Sell",
    dividend: "Dividend",
    fee: "Fee",
  } as Record<string, string>,
  txUnits: "Units",
  txUnitPrice: "Price per unit",
  txAmount: "Amount",
  txFee: "Fee (optional)",
  txDate: "Date",
  txReason: "Why did you decide this? (your decision journal)",
  txRisks: "Which risks did you understand?",
  txMore: "Add a fee or your reason",
  txMoreHide: "Hide extra details",
  txDone: "Recorded. The figures above are updated.",
  txSave: "Record",
  txHistory: "History",
  txSellTooMuch: "You cannot sell more units than you held on that date.",
  txInvalid: "Check the units, price and amount.",
  txLine: (kind: string, units: string, price: string) =>
    `${kind} ${units} × ${price}`,
  // Money personality (D-045)
  personaTitle: "Your money personality",
  traitsTitle: "Your three traits",
  personaIntro:
    "Read from your own records: when you spend and on what. No comparison with other people — we have no such data.",
  personaEntry: (name: string) => `Your pattern: ${name}`,
  personaEntryNoData: "Record a little more and we will read your pattern",
  personaName: {
    paydaySprinter: "Payday sprinter",
    weekender: "Weekend spender",
    focused: "Focused on one thing",
    steady: "Steady",
  } as Record<string, string>,
  personaLine: {
    paydaySprinter:
      "Most of your everyday spending happens in the first week after the salary, then the month gets tighter.",
    weekender:
      "Your everyday spending concentrates on the weekend more than on the rest of the week.",
    focused: "Nearly half of your everyday spending goes to one category.",
    steady:
      "Your spending is spread fairly evenly across the days and the categories — a hard pattern to achieve.",
  } as Record<string, string>,
  personaTip: {
    paydaySprinter:
      "Move your planned saving aside on payday itself, before the week starts.",
    weekender:
      "Give the weekend its own limit instead of a limit for the whole month.",
    focused:
      "One limit on that category changes your month more than ten small decisions.",
    steady:
      "Keep it, and move the surplus to a goal so it does not get spread out.",
  } as Record<string, string>,
  personaNeedsData: (expenses: number, need: number) =>
    `A first reading needs about ${need} everyday expenses over ten days or more. You have ${expenses} so far.`,
  personaProgressExpenses: (have: number, need: number) =>
    `Everyday expenses: ${have} of ${need}`,
  personaProgressDays: (have: number, need: number) =>
    `Days covered: ${have} of ${need}`,
  personaProvisional: "Early reading",
  personaProvisionalNote: (days: number, _need: number) =>
    `Read from ${days} days. It settles after three weeks, and can change until then.`,
  traitTitle: {
    paydayRush: "Right after the salary",
    weekend: "The weekend",
    focus: "Largest category",
  } as Record<string, string>,
  traitText: (baseline: string) => `Even spread would be ${baseline}`,
  traitStrong: "Clear",
  traitNormal: "Balanced",
  gPayFirstTitle: (amount: string, goal: string) =>
    `Pay yourself first: move ${amount} to "${goal}"`,
  gPayFirstWhy: (days: number, amount: string) =>
    `${days === 0 ? "Your salary arrives today" : `Your salary arrived ${days === 1 ? "1 day" : `${days} days`} ago`} — the easiest moment to put this month's planned saving (${amount}) aside, before it is spread across spending. The amount comes from your personal plan; you can change it.`,
  gSeasonTitle: (season: string, days: number) =>
    `${season} is about ${days} days away — start a small fund for it`,
  gSeasonWhy: (season: string, date: string, months: number) =>
    `Spending usually rises before and during ${season}. Saving for it in ${months === 1 ? "1 monthly step" : `${months} monthly steps`} is lighter than paying it all at once. The expected date (${date}) is approximate and depends on the moon sighting. Set the amount that suits you.`,
  seasonName: { ramadan: "Ramadan & Eid", eidAdha: "Eid al-Adha" } as Record<
    "ramadan" | "eidAdha",
    string
  >,
  seasonGoalName: (key: "ramadan" | "eidAdha", year: number) =>
    `${key === "ramadan" ? "Ramadan & Eid" : "Eid al-Adha"} ${year}`,
  // Search & filters
  searchPlaceholder: "Search notes or categories",
  searchScope: (month: string) => `Searching in ${month}`,
  // D-218: one period at a time on the transactions list.
  txPeriod: "Period",
  txPeriodDay: "Today",
  txPeriodWeek: "This week",
  txPeriodMonth: "Month",
  unusualTag: "Unusual",
  filterByCategory: "Filter by category",
  filterAll: "All",
  resultsSummary: (n: number, total: number, sum: string) =>
    `${n} of ${total} · total ${sum}`,
  noResults: "No matching expenses",
  noResultsBody: "Try another word or clear the filters.",
  clearFilters: "Clear filters",
  clearSearch: "Clear search",
  // Goal pause
  goalPause: "Pause",
  goalResume: "Resume",
  goalPausedNote: "Paused — kept as is, and left out of guidance and alerts.",
  // Net worth & obligations
  wealthTitle: "Net worth",
  wealthOpen: "Net worth & obligations",
  wealthDefinition:
    "What you own minus what you owe — only what you recorded here.",
  wealthGoalsNote:
    "Goal savings are not added here: list the account that holds them as an asset, so nothing is counted twice.",
  assetsTitle: "What you own",
  debtsTitle: "What you owe",
  addAsset: "Add asset",
  addDebt: "Add obligation",
  editAsset: "Edit asset",
  editDebt: "Edit obligation",
  noAssets: "No assets yet — accounts, cash, gold, a car…",
  noDebts: "No obligations recorded.",
  estimateTag: "Estimate",
  estimatedPart: (amount: string) => `${amount} of it is an estimate`,
  wealthInAccounts: (amount: string) => `${amount} of it in your accounts`,
  wealthOwedAccounts: (amount: string) => `${amount} of it on your accounts`,
  valueAsOf: (date: string) => `Value as of ${date}`,
  assetKind: {
    cash: "Cash",
    bank: "Bank account",
    investment: "Investment",
    gold: "Gold",
    property: "Property",
    vehicle: "Vehicle",
    other: "Other",
  } as Record<string, string>,
  debtRemaining: (remaining: string, original: string) =>
    `${remaining} left of ${original}`,
  debtMonthly: (amount: string) => `${amount} a month`,
  debtDue: (day: number) => `due on day ${day}`,
  debtRate: (rate: string) => `${rate}% a year`,
  debtNoRate: "no interest recorded",
  debtPaidOff: "Paid off",
  payoffBase: (months: string, when: string, interest: string) =>
    `At this payment: paid off in ${months} (around ${when}), with about ${interest} of interest.`,
  payoffNever:
    "This payment doesn't cover the monthly interest — the balance would never be paid off.",
  payoffExtra: (extra: string, months: string, interest: string) =>
    `Paying ${extra} more a month: done ${months} sooner, saving about ${interest} of interest.`,
  payoffBaseNoInterest: (months: string, when: string) =>
    `At this payment: paid off in ${months} (around ${when}). No interest on this one.`,
  payoffExtraNoInterest: (extra: string, months: string) =>
    `Paying ${extra} more a month: done ${months} sooner.`,
  payoffAssumption:
    "Assumes a fixed rate, no fees and no new borrowing — an estimate, not a bank statement.",
  noPaymentPlan: "Add a monthly payment to see a payoff plan.",
  recordPayment: "Record a payment",
  alsoExpense: "Also add it to this month's expenses",
  errPaymentTooMuch: "More than what remains",
  monthsCount: (n: number) => (n === 1 ? "1 month" : `${n} months`),
  debtName: "Name (e.g. car loan)",
  debtRemainingLabel: "Amount remaining now",
  debtRateLabel: "Annual interest rate % (optional)",
  debtPaymentLabel: "Monthly payment (optional)",
  debtDueLabel: "Due day of the month (optional)",
  errRate: "Enter 0–100, at most 2 decimals",
  errDueDay: "Enter a day from 1 to 31",
  deleteDebtConfirm: "Delete this obligation and its payments?",
  assetName: "Name (e.g. savings account)",
  assetValue: "Current value",
  assetType: "Type",
  assetIsEstimate: "This value is an estimate",
  deleteAssetConfirm: "Delete this asset?",
  // Export
  importTitle: "Import expenses",
  importButton: "Import from a CSV file",
  importFailed: {
    noColumns:
      "No date column and amount column found in the first row. Open the file and make sure the first row has column names (Date, Amount).",
    tooMany:
      "The file is large (over 5,000 rows). Split it and import each part.",
    empty: "The file is empty or has only the header row.",
  },
  importNothingNew: (dup: number, bad: number, credits: number) =>
    `Nothing new to add. Already here: ${dup} · unreadable: ${bad} · credits ignored: ${credits}.`,
  importConfirmTitle: "Confirm import",
  importConfirmBody: (
    n: number,
    total: string,
    dup: number,
    bad: number,
    credits: number,
  ) =>
    `${n} expenses will be added, totalling ${total}.\nSkipped, already here: ${dup}\nUnreadable: ${bad}\nCredits ignored: ${credits}\nCategories come from the file or the note; you can change them afterwards.`,
  importConfirmAction: "Import",
  cycleTitle: "Month starts on",
  cycleHint:
    "Pick your payday and your month starts then. Nothing you entered changes, only how it is grouped.",
  cycleFirst: "1st",
  tourSkip: "Skip tour",
  tourNext: "Next",
  tourCount: (i: number, n: number) => `${i} of ${n}`,
  tourHeadlineTitle: "This is your daily number",
  tourHeadlineBody:
    "What is left this month, and under it how much you can spend today without worry.",
  tourEyeTitle: "Hide the numbers",
  tourEyeBody:
    "Tap the eye to hide every amount when you are around people, and again to show them.",
  tourQuickTitle: "Log in one tap",
  tourQuickBody:
    "Pick a category here to record an expense in as few taps as possible.",
  tourAddTitle: "The add button",
  tourAddBody:
    "Tap + to choose what to add: an expense, income, a goal or a debt.",
  tourTabsTitle: "Move between sections",
  tourTabsBody:
    "Transactions, budget, accounts and your profile. Goals, analytics, your summary, wealth and the rest are in Profile.",
  tourFirstTitle: "Start with your first expense",
  tourFirstBody:
    "Record anything you spent today and watch your daily number update right away.",
  tourFirstAction: "Add my first expense",
  tourLater: "Later",
  backupDueTitle: "Save a copy of your data",
  backupDueBody:
    "Your data lives only on this phone. If you change phones or the app is deleted, it is gone. One copy, saved to your files or sent to yourself, is enough.",
  backupNow: "Save a copy now",
  backupLast: (date: string) => `Last copy: ${date}`,
  backupNever: "No copy saved yet",
  exportTitle: "Export your data",
  exportBody:
    "The file is created on this phone and you choose where to send it (Files, email, Drive…). Nothing is uploaded by Tharwati.",
  backupPlainNote: "The backup file is not encrypted: anyone who gets it can read it. Keep it somewhere you trust and do not send it to anyone.",
  exportJson: "Full backup (JSON)",
  exportCsv: "Expenses for Excel (CSV)",
  exportRestoreNote:
    "Keep the backup file somewhere safe: it is the only copy outside this phone.",
  restoreBackup: "Restore from a backup",
  restoreConfirmTitle: "Replace everything with this backup?",
  restoreConfirmBody: (
    expenses: number,
    incomes: number,
    goals: number,
    date: string,
  ) =>
    `The backup${date ? ` from ${date}` : ""} holds ${expenses} expenses, ${incomes} income entries and ${goals} goals. Everything on this phone now will be replaced. This cannot be undone.`,
  restoreConfirmAction: "Replace and restore",
  restoreDone: "Your data was restored.",
  restoreFailed: {
    notJson: "This file is not a backup: it could not be read.",
    notTharwati: "This file was not made by Tharwati.",
    unknownFormat: "This backup is in a format this version cannot read.",
    newerSchema:
      "This backup was made by a newer version of Tharwati. Update the app first.",
    malformed: "This backup is damaged or was edited. Nothing was changed.",
  } as Record<
    "notJson" | "notTharwati" | "unknownFormat" | "newerSchema" | "malformed",
    string
  >,
  restoreWriteFailed:
    "The backup could not be written, so nothing was changed. Your current data is as it was.",
  backupPwSetTitle: "Protect the backup with a password",
  backupPwSetBody: (n: number) =>
    `Choose a password (at least ${n} characters). Without it nobody can open the backup, and if you forget it we cannot recover it.`,
  backupPwEnterTitle: "Enter the backup password",
  backupPwLabel: "Password",
  backupPwConfirm: "Type the password again",
  backupPwShort: (n: number) => `Too short: at least ${n} characters.`,
  backupPwMismatch: "The two passwords do not match.",
  backupPwNoRecovery: "There is no password recovery. Keep it somewhere safe.",
  backupPwOk: "Continue",
  exportEncrypted: "Encrypted backup (password)",
  restoreWrongPassword: "Wrong password, or the file is damaged. Nothing was changed.",
  restoreSafetyFailed: "A safety copy of your current data could not be saved, so the restore was stopped. Nothing was changed.",
  restoreSafetyCopy: "Undo the last restore",
  restoreSafetyCopyNote: (date: string) =>
    `Before every restore an encrypted safety copy is kept on this device (latest: ${date}).`,
  restoreSafetyNone: "No safety copy is stored.",
  exportUnavailable: "Sharing is not available on this device.",
  csvHeader: ["Date", "Category", "Amount", "Currency", "Note"],
};

export type Strings = typeof en;
