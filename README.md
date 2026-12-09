# ثروتي — Tharwati

> **Documentation index:** [docs/INDEX.md](docs/INDEX.md): every document, with its status (canonical, reference or historical).

> **Active app: [`expo-app/`](expo-app/README.md)** (Expo / React Native, runs in Expo Go, APK via EAS Build).

Personal finance app, Arabic-first, starting in Oman (OMR, 3 decimals) — Android and iPhone.

> Status: **release candidate 0.9.0 (Expo)** — tested on the host (`tsc`, Jest); **not yet tested on a real
> device** and not published. See [PROJECT_STATUS.md](PROJECT_STATUS.md) and [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md).

## Features (Expo app)
- Income, expenses (quick add with keypad or free text such as «قهوة 500 بيسة»), categories, budgets, search and filters
- Savings goals (pause), obligations with payoff plans, assets and net worth, savings calculator
- "Your next step": ranked guidance with its reason, one action and "not now" — incl. Ramadan/Eid season funds and "pay yourself first" on payday
- Analytics: health score, safe-to-spend per day, month-end forecast, spending calendar, recurring payments
- Wealth principles from popular money books, checked against your own numbers
- Investing: readiness, holdings by type, cost of waiting on your own assumption, learning and safety — no product advice
- Arabic RTL and English, light/dark, Arabic or Western digits, app lock, hide amounts, export JSON/CSV, delete all
- Local-only: no account, no server, no ads, no tracking

Details: [expo-app/README.md](expo-app/README.md) · decisions: [DECISIONS.md](DECISIONS.md) · formulas: [docs/ANALYTICS.md](docs/ANALYTICS.md).

---

> The earlier Flutter prototype was removed from the tree (D-110). It is kept in git history: `git checkout 56cdcaa -- lib test pubspec.yaml`.

## Documentation
| File | Contents |
|---|---|
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | What actually exists and is verified, blockers |
| [ROADMAP.md](ROADMAP.md) | Phases A–D, P0/P1/P2 |
| [TASKS.md](TASKS.md) | Done / next, owners, owner actions |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Layers, data model, migrations, RTL, design system |
| [DECISIONS.md](DECISIONS.md) | Decision log |
| [SECURITY.md](SECURITY.md) | Threat model, residual risks |
| [PRIVACY.md](PRIVACY.md) | Data inventory and guarantees |
| [TESTING.md](TESTING.md) | Test suites, acceptance journey, gaps |
| [RELEASE.md](RELEASE.md) | Signing, Play Console, rollout, rollback |
| [docs/FINANCE_FORMULAS.md](docs/FINANCE_FORMULAS.md) | Every formula, unit, edge case |

## Disclaimer
Tharwati is a planning tool. It does not provide investment, tax or legal advice, and any return
figures are hypothetical illustrations, not forecasts or guarantees.

Font: IBM Plex Sans Arabic, © IBM Corp., SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
