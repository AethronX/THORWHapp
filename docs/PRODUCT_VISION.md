# Product Vision — Tharwati (ثروتي)

> **Canonical vision document.** It consolidates, and does not replace, the history in `VISION_GULF.md`, `STRATEGY_3Y.md`, `ROADMAP_2027.md` and `TRANSFORMATION_PLAN.md`. Where they disagree, this file and [DECISION_LOG](DECISION_LOG.md) win.

## 1. Vision

**The most trusted intelligent personal-finance manager in the Gulf**: a private, Arabic-first companion that helps a person understand today's money, decide the next step and build wealth over years. It never sells their data and never pushes a product.

Working name for the program: *Intelligent Financial Life Platform*.

## 2. Mission

Turn a person's own records into **clear, honest, explainable decisions**:
- what can I spend today;
- what is coming;
- am I on pace for my goals;
- what is my next best step, and why.

## 3. Market

| Stage | Market | Default currency | Notes |
|---|---|---|---|
| 1 | **Oman** | OMR (3 decimals) | Launch market. Omani rial sign ⃄ supported (D-044) |
| 2 | GCC: UAE, KSA, Qatar, Kuwait, Bahrain | AED, SAR, QAR, KWD, BHD | Expats and cross-border spending make **multi-currency** a core need, not a nice-to-have |
| 3 | Wider Arab region | 26 currencies already defined (D-055) | Country packs: weekend, pay-day norms, Hijri |

Languages: **Arabic (primary, RTL) and English**, both complete in `src/ui/i18n.ts`.

## 4. Who it is for

- **Salaried professionals** with a fixed monthly salary, recurring obligations (rent, car loan, school fees) and goals (marriage, home, Hajj, education).
- **Expatriates** who earn in one currency and spend or remit in others.
- **Families** managing seasonal spikes: Ramadan, Eid, school year, summer travel (`domain/seasons.ts`).

## 5. Product principles (non-negotiable)

1. **Private by construction.** Data stays on the device:
   - no account, server, tracking or ads (D-002, owner rules);
   - any future sync must be end-to-end encrypted and owner-approved.
2. **Honest numbers:**
   - money is always integer minor units;
   - projections are labelled as estimates;
   - nothing is invented: no market prices, FX rates, returns or reviews.
3. **Explainable intelligence.** Every insight has a "why" (`app/why.tsx`). No black-box advice.
4. **Education, not advice.** No investment recommendations, promised returns or product pushing (D-041, D-050).
5. **Respect the user:**
   - no dark patterns, guilt streaks, fake urgency or countdowns;
   - the free tier stays genuinely useful (`domain/plus.ts`).
6. **Arabic-first quality.** RTL is designed, not mirrored. Arabic copy is written, not translated (`docs/COPY_AR.md`).

## 6. What "best in the world" means here, measurably

Success metrics are **proposals to be measured**, not results. No numbers below are claimed as achieved.

| Dimension | Target signal | How it can be measured without tracking |
|---|---|---|
| Speed of capture | An expense is recorded in under 5 s | On-device timing in QA sessions |
| Trust | Zero money-arithmetic defects | Property tests and reference values (`TESTING_STRATEGY.md`) |
| Clarity | A user can answer "what can I spend today?" in one glance | Moderated usability tests (`BEHAVIORAL_STUDY.md` method) |
| Retention of habit | Weekly active recording | Opt-in, on-device-only stats; nothing is sent unless the owner later approves a privacy-preserving method |
| Quality | Crash-free sessions | Store consoles (aggregate, OS-provided) |

## 7. Non-goals (until the owner decides otherwise)

- Bank account linking, screen-scraping or any invented banking integration.
- Cloud AI or any service that transfers user financial data off the device.
- Ads, data sale or third-party analytics SDKs.
- Investment recommendations, trading, or promised returns.
- Lending or credit products.

## 8. Owner decisions that shape the vision

These are open; see [DECISION_LOG](DECISION_LOG.md):
- Billing (Tharwati+) activation: pending.
- Encrypted DB and Android screenshot protection: pending (new dependencies).
- FX source policy: manual only vs bundled official pegs.
- Archiving the legacy Flutter app.
