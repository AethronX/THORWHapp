# Implementation Roadmap (incremental)

The rules every step follows:
- no feature is deleted;
- no working module is rewritten;
- each step is one small PR with tests;
- every schema change is additive;
- steps marked **[approval]** wait for the owner.

Supersedes the scheduling parts of `ROADMAP.md`, `docs/ROADMAP_2027.md` and `docs/TRANSFORMATION_PLAN.md` (kept as history).

## Phase 0 — Foundations (no behaviour change)

| Step | Deliverable | Exit criteria |
|---|---|---|
| 0.1 | ESLint config (`eslint-config-expo`) + CI job (dev dependency only) | `npx expo lint` passes in CI |
| 0.2 | `core/money.ts`: one rounding helper; route bare `Math.round` money calls through it | Same outputs; all tests green |
| 0.3 | Split `i18n.ts` per feature (same keys, same strings) | Type-checked key parity ar ↔ en |
| 0.4 | Split `components.tsx` and `(tabs)/index.tsx` into files; repository split behind the same facade | No public API change; tests green |
| 0.5 | Docs index: README links to the canonical set; old docs marked "historical" | One entry point |
| 0.6 **[approval]** | Flutter app: move to `legacy/` and drop its CI job (or keep) | CI time halved; nothing deleted without approval |

## Phase 1 — Security hardening **[approval: new native dependencies]**

| Step | Deliverable | Exit criteria |
|---|---|---|
| 1.1 | Android FLAG_SECURE when the lock is on (`expo-screen-capture`) | Device test: blank app-switcher snapshot |
| 1.2 | SQLCipher + key in `expo-secure-store`; copy → verify → swap migration | Device test on a populated DB; plaintext removed only after verification; rollback test |
| 1.3 | iCloud backup decision (exclude or disclose) | Privacy policy matches behaviour |
| 1.4 | Restore fuzz tests; `npm audit` report job | No crash on 10k random inputs |
| 1.5 (optional) | Password-encrypted backup | Round-trip test; wrong password is rejected |

## Phase 2 — Multi-currency foundation

| Step | Deliverable | Exit criteria |
|---|---|---|
| 2.1 | Schema v4 (accounts, per-expense currency, `original_minor`, `fx_rate_e9`, income day, transfers, recurring_rules); migration test from v1, v2 and v3 DBs | Old rows untouched; `amount_minor` semantics unchanged |
| 2.2 | `domain/fxConvert.ts` (BigInt) + golden tables | Exact results; property tests |
| 2.3 | Expense editor: optional currency + rate (user-entered); converted amount shown before save | UI tests; RTL screenshots |
| 2.4 | Accounts screen + default account; balances | Balance = opening + in − out, tested |
| 2.5 **[approval]** | Bundled official GCC peg values as *suggestions* (sources verified) — or manual only | Owner decision recorded |
| 2.6 | Backup format 2 (reads format 1) | Round-trip tests |

## Phase 3 — Cash-flow fidelity

| Step | Deliverable |
|---|---|
| 3.1 | Income with an optional day; payday-aware safe-to-spend uses it |
| 3.2 | Recurring rules: create from a detected pattern in one tap; entries are *suggested*, never auto-posted |
| 3.3 | Transfers between accounts (including cross-currency) |
| 3.4 **[approval]** | Loan payment rule (expense, debt reduction, or both) |

## Phase 4 — Intelligence v2 (on-device)

| Step | Deliverable |
|---|---|
| 4.1 | Cash-flow calendar (recurring + dues + income days) |
| 4.2 **[approval]** | Local reminders: bill due, goal check-in; opt-in; no server |
| 4.3 | SMS share-to-add: candidate review screen (parser exists) |
| 4.4 | Ask: more intents, English parity, evaluation set in CI |
| 4.5 | On-device category model v2 (synthetic evaluation only) |

## Phase 5 — GCC readiness and release

| Step | Deliverable |
|---|---|
| 5.1 | Country packs: weekend, pay-day norms, seasonal calendar per GCC country |
| 5.2 | English copy review; Arabic copy review (`COPY_AR.md`) |
| 5.3 | Device QA (`THARWATI_QA.md`), accessibility on device, large fonts |
| 5.4 **[approval]** | Billing adapter + store products |
| 5.5 **[approval]** | Store submission (Oman first) |

## Dependency graph

```
0.x ─► 1.x ─────────────────────────────► 5.3 ─► 5.5
0.x ─► 2.1 ─► 2.2 ─► 2.3 ─► 2.4 ─► 3.3
            └► 3.1 ─► 3.2 ─► 4.1 ─► 4.2
                                 4.3, 4.4, 4.5 (independent after 0.x)
```

## Estimation note

No effort estimates are given: the project has a single owner and an AI engineer, and there is no historical velocity to base them on. Each step is sized to be reviewable in one sitting.
