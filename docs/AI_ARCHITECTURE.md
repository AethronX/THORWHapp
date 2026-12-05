# AI / Intelligence Architecture

> "AI" in Tharwati today means **deterministic, explainable, on-device intelligence**: rules, statistics and a small learned preference model. There is **no machine-learning model and no LLM**, on device or in the cloud (D-011). Store copy must describe it accurately.

## 1. Principles (binding)

1. **On-device only.** No user financial data is sent to any model or service. Cloud AI is out of scope under the owner rule unless the owner explicitly decides otherwise.
2. **Explainable.** Every output carries the inputs and the rule that produced it ("why"), and a user can see them (`app/why.tsx`, guidance reasons).
3. **Honest uncertainty:**
   - no verdict without enough data (for example, goal pace needs 30+ days and persona has two gates, D-052);
   - forecasts are labelled as readings, not promises.
4. **No advice on products.** Education and checks only; no buy or sell suggestions; no return predictions (D-041, D-050).
5. **User control.** "Not now" on any step; feed learning can be reset (`feedReset`); nothing is irreversible.
6. **No manipulation.** No streak guilt, fake urgency or variable-reward loops.

## 2. Components as built

| Component | Technique | Input | Output | File |
|---|---|---|---|---|
| Smart category on quick add | Frequency and recency over own history | Amount, recent entries | Suggested category | `app/quick-add.tsx`, `domain/textEntry.ts` |
| Insights | Rules with thresholds | Month vs previous month | Short statements | `domain/insights.ts` |
| Patterns | Robust statistics (median, ±5 % / 15 % bands, day spacing) | Expense history | Recurring payments, unusual expense, weekday habit | `domain/smart.ts` |
| Forecasts | Pace extrapolation | Spend to date, contributions | Month-end projection, budget run-out, goal ETA | `domain/forecast.ts`, `analytics.ts` |
| Guidance ("next step") | Ordered rule engine with sufficiency checks and review dates | Whole state | One step + reason + action | `domain/guidance.ts` |
| «لك» feed | On-device preference learning (per-topic weights from taps, dismissals and dwell signals) blended with impact and urgency | Candidate cards, `feed_prefs` | Ranked cards | `domain/feed.ts`, `state/feed.ts` |
| Ask Tharwati | Intent matching (Arabic/English patterns) → selector queries → templated answers | Typed question | Answer with numbers and a link | `domain/ask.ts`, `state/assistant.ts` |
| Persona | Behavioural features with gates | History | Readable pattern | `domain/persona.ts` |
| Principles | Popular money-book rules checked against own data | State | Pass / gap per rule | `domain/principles.ts` |
| Bank SMS reader | Pattern parser; returns `null` rather than guess | Message text | Candidate expense | `domain/smsParse.ts` (not wired yet) |

## 3. Data flow

```
SQLite ─► repository ─► AppController state ─► selectors (pure) ─► domain intelligence (pure)
                                                         │                     │
                                                         └──── UI cards ◄──────┘
user signals (tap / dismiss / not now) ─► controller.feedLearn / dismissGuidance ─► settings (JSON)
```

All learned state is a small JSON blob in `settings`. It is included in backups and removed by "delete all data".

## 4. Roadmap (incremental, still on-device)

| Step | What | Why | Dependency |
|---|---|---|---|
| A1 | Wire the SMS share sheet → candidate review screen | Faster capture with zero permissions | Share-intent adapter (Phase 4) |
| A2 | Cash-flow calendar intelligence (recurring rules + income day) | "What lands and leaves this week" | Schema v4 (Phase 2–3) |
| A3 | Local reminders driven by guidance and upcoming dues | Habit support without a server | Local notifications dependency (owner approval) |
| A4 | Ask: more intents, follow-ups, English parity, evaluation set | Coverage | A curated synthetic Q&A test set |
| A5 | Category suggestion model v2 (on-device naive Bayes over note tokens) | Better auto-categorisation | None (pure TS); measured on synthetic data only |
| A6 | *Option, not planned:* on-device small language model for free-form Ask | Natural language | Model size, device support, owner decision; must keep the "why" |

## 5. Evaluation

Each component gets a **fixed synthetic test set** under `__tests__/`, with expected outputs. No real user data is used (owner rule). A change that reduces accuracy on the set fails CI.

Metrics to add:
- Ask intent accuracy;
- SMS parse precision (a wrong amount is worse than none);
- category-suggestion top-1 accuracy.

## 6. What would change if cloud AI were ever approved

This is recorded for completeness only; **it is not proposed**. It would require all of:
- explicit opt-in per use;
- data minimisation (aggregates, never raw notes);
- a provider with no-retention terms;
- disclosure in the privacy policy and store labels;
- an ADR in [DECISION_LOG](DECISION_LOG.md).

Until then, nothing in the architecture depends on it.
