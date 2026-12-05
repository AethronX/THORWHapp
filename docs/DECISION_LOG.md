# Decision Log (ADR index)

The full decision history (D-001 … D-065, Arabic and English) lives in the root **`DECISIONS.md`**, which stays the source of truth. This file is an English index of the architecture-relevant decisions, plus new ADRs from the 2026-12-05 audit.

## A. Architecture decisions already in force

| ADR | Decision | Source |
|---|---|---|
| ADR-001 | Local-only: no account, no backend | D-002 |
| ADR-002 | Money as integer minor units, parsed from strings | D-004, D-017 |
| ADR-003 | One ledger currency per data set; currency locked once money is recorded | D-005, D-054 |
| ADR-004 | Calendar dates stored as local `YYYY-MM-DD` strings | D-006 |
| ADR-005 | Income recorded per month | D-007 |
| ADR-006 | Categories with history are archived, not deleted | D-009 |
| ADR-007 | Goal saved = sum of contributions (derived, not stored) | D-010 |
| ADR-008 | Rule-based insights, no AI model | D-011 |
| ADR-009 | Return scenarios use user-entered rates, always shown next to 0 % | D-012 |
| ADR-010 | Android system backup disabled | D-015 |
| ADR-011 | Rebuild in Expo / React Native (owner decision); Flutter v0.1 superseded | D-019 |
| ADR-012 | Obligations, assets, net worth: manual, explicit, no double counting | D-034 |
| ADR-013 | Manual export via share sheet; restore added later, verified and atomic | D-035, D-058 |
| ADR-014 | Bank SMS parsed on device only; no SMS permission | D-047 |
| ADR-015 | Investing section is educational; no product advice | D-041, D-050 |
| ADR-016 | 26 Arab and common currencies, country decides weekend, Hijri calendar | D-055 |
| ADR-017 | Investments ledger with BigInt money maths and a decision journal | D-059 |
| ADR-018 | On-device learned «لك» feed ranking; resettable | D-063 |
| ADR-019 | v2 visual language (one large number, sections, ScreenHeader) | D-064, D-065 |

## B. New ADRs from this audit

All are **Proposed**: nothing is implemented until the owner approves.

### ADR-020 — Canonical documentation set *(Accepted with this audit: docs only)*
- **Context:** about 40 overlapping docs.
- **Decision:** `PROJECT_AUDIT.md` plus the 12 files in `docs/` listed in the audit are canonical. Older docs stay as history; nothing is deleted.
- **Consequences:** one entry point. Stale docs are marked "historical" in Phase 0.5.

### ADR-021 — Additive schema v4 for multi-currency and accounts *(Proposed)*
- **Decision:** keep `amount_minor` as the ledger-currency amount. Add nullable `currency`, `original_minor` and `fx_rate_e9` to expenses, plus `accounts`, `transfers`, `recurring_rules` and `incomes.day`. Never rescale existing rows.
- **Alternatives rejected:**
  - re-denominating everything into a base currency loses the original amounts;
  - a float rate breaks M1.
- **See:** [DATABASE_ARCHITECTURE §5](DATABASE_ARCHITECTURE.md).

### ADR-022 — FX rates are user-entered and stored per transaction *(Proposed)*
- **Decision:** there is no market-data feed. The rate is an integer scaled by 10^9; conversion uses BigInt.
- **Open:** bundled official pegs as suggestions (owner decision).

### ADR-023 — Platform ports with no-op adapters *(Proposed)*
- **Decision:** native features sit behind interfaces, as `Billing` does today: screen capture, secure key, notifications, share intake. Each has a no-op adapter.
- **Consequence:** tests and Expo Go keep working, and features can be switched on per owner approval.

### ADR-024 — Encrypted database via SQLCipher with copy → verify → swap *(Proposed, needs approval)*
- **See:** [SECURITY_ARCHITECTURE §4](SECURITY_ARCHITECTURE.md) S2.

### ADR-025 — Legacy Flutter app archived, not deleted *(Proposed, needs approval)*
- **Decision:** move `lib/`, `test/`, `android/`, `ios/` and `pubspec.*` to `legacy/flutter/` and remove the Flutter CI job.
- **Reversible:** yes.

### ADR-026 — One rounding helper for money (`core/money.ts`) *(Proposed)*
- **Decision:** all minor-unit rounding goes through one module.
- **Behaviour:** unchanged.

## C. Open owner decisions

| # | Question | Blocks |
|---|---|---|
| O-1 | Activate billing (Tharwati+)? | 5.4 |
| O-2 | New native dependencies for security (screen capture, secure store, SQLCipher)? | Phase 1 |
| O-3 | Archive the Flutter app? | 0.6 |
| O-4 | FX: manual only, or bundled official pegs as suggestions? | 2.5 |
| O-5 | Loan payment = expense, debt reduction, or both? | 3.4 |
| O-6 | Local notifications dependency? | 4.2 |
| O-7 | iCloud backup of the DB: exclude or disclose? | 1.3 |
