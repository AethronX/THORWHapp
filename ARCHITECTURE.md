# Architecture — Tharwati (Expo app)

Offline, Arabic-first personal finance on Expo SDK 57, React Native 0.86, React 19, TypeScript (strict), expo-sqlite and expo-router.

Everything stays on the device. There is no server, no account, no tracking and no ad SDK.

## Layers (`expo-app/src/`)

Each layer imports only from the layers above it in this table. `__tests__/structure.test.ts` enforces this.

| Layer | Holds | May import |
|---|---|---|
| `core/` | Pure helpers: money in integer minor units, amount parsing, calendar dates, digits, currencies | nothing |
| `config/` | Build-time constants | core |
| `domain/` | Pure finance logic: engine, guidance, forecasts, freedom, persona, ledger, models | core, config |
| `data/` | SQLite: the `db` driver seam, `schema` and migrations, the `repository`, `rows` mapping, `validation`, `backupTables`, `settingKeys` | core, domain, config |
| `state/` | `AppController` (one store, loads from the repository), `selectors`, assistant, feed | core, domain, data, config |
| `ui/` | The shared design system: `theme` tokens, `components/` (Text, Screen, Layout, Buttons, Display, Inputs, Feedback), icons, charts, motion, glass, `i18n/` (`ar.ts`, `en.ts`), format, `AppContext` | everything above |
| `features/<name>/` | Screens and their pieces: home, expenses, income, analytics, goals, wealth, invest, settings, guide, onboarding | everything above, never another feature |
| `app/` | Expo Router routes only. A route is one line that re-exports its feature screen; `_layout` files set up navigation | everything |

## Rules that tests enforce

- **Layering:** layers import only downwards, and no feature imports another feature.
- **Routes:** route files stay thin (at most 6 lines), apart from `_layout`.
- **File size:** no source file is longer than 700 lines. The string files are the exception.
- **Lint:** zero errors and zero warnings (`eslint . --max-warnings 0`), as a CI gate.
- **Money:** amounts are integers in minor units (baisa for OMR). Floating-point money is never stored.
- **Design:** the design-system tests check minimum tap targets, contrast, type scale and colour harmony.
- **Copy:** the voice test keeps the Arabic copy free of single-country slang.

## State

- **Store:** `AppController` holds one immutable `AppState`. Every write goes through the controller to the repository and then reloads the month, so the screen and the database cannot disagree.
- **Subscriptions:** screens read the state with `useAppState()` and derive figures with pure functions from `state/selectors`.
- **Ordering:** loads are sequence-numbered, so a slow load never overwrites a newer one.

## Data

- **Schema:** SQLite, with numbered migrations in `data/schema.ts`. A migration only adds tables or columns; nothing destructive.
- **Backup:** export reads every table in one transaction. Restore replaces all data in one transaction, checks every column name, verifies row counts and foreign keys before it commits, and rolls back on any doubt.

## Localisation and RTL

- **Strings:** one file per language in `ui/i18n/`. `Strings` is the type of the English dictionary, so a key missing in Arabic is a compile error.
- **Layout direction:** set explicitly by the app, not by the device language.

## Testing

- **Unit tests:** plain Jest for the domain and the data layer.
- **End-to-end:** the real router (`renderRouter('./src/app')`) runs on a sql.js-backed database.
- **Protected suite:** `__tests__/ui.test.tsx` is protected. It may change only with the owner's permission.
- **More:** see `TESTING.md`.
