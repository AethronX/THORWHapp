# Documentation Index (official)

**One entry point for every document in the repository.** Created in Phase 0 (D-066 / ADR-020).

- **No document was deleted, moved or rewritten.** Older documents keep their content and are classified below.
- Where two documents disagree, the **Canonical** one wins. After it comes the decision log (`DECISIONS.md` plus `docs/DECISION_LOG.md`), then the code.

Status key:
- **Canonical**: the current source of truth; keep it up to date.
- **Reference**: still accurate for its narrow scope; used by the canonical docs.
- **Historical**: kept for context; may describe superseded plans or the legacy Flutter app.

## 1. Start here

| Document | Purpose | Status |
|---|---|---|
| [`README.md`](../README.md) | What the app is; how to run it | Canonical (top), Historical (Flutter section) |
| [`expo-app/README.md`](../expo-app/README.md) | Run, test and build the live Expo app | Canonical |
| [`PROJECT_AUDIT.md`](../PROJECT_AUDIT.md) | Discovery audit (2026-12-05): every area classified | Canonical |
| [`docs/PHASE_0_COMPLETION_REPORT.md`](PHASE_0_COMPLETION_REPORT.md) | What Phase 0 changed, with results | Canonical |

## 2. Product

| Document | Purpose | Status |
|---|---|---|
| [PRODUCT_VISION](PRODUCT_VISION.md) | Vision, market (Oman → GCC), principles, non-goals | **Canonical** |
| [MASTER_PRODUCT_BLUEPRINT](MASTER_PRODUCT_BLUEPRINT.md) | Capability map with status per capability | **Canonical** |
| [IMPLEMENTATION_ROADMAP](IMPLEMENTATION_ROADMAP.md) | Phases 0–5 with exit criteria and approvals | **Canonical** |
| [METRICS](METRICS.md) | Metric definitions and hypotheses | Reference |
| [retention/](retention/RETENTION_AUDIT.md) — AUDIT, STRATEGY, ROADMAP, ANALYTICS_SPEC, NOTIFICATION_STRATEGY, ONBOARDING_OPTIMIZATION, AB_TESTING_PLAN, DASHBOARD_SPEC, PRIVACY_AND_DATA_POLICY | Retention audit and 90-day plan; awaiting owner approval (D1–D5) | **Proposed** |
| [VOICE_GUIDE](VOICE_GUIDE.md) | Neutral Gulf Arabic voice (D-080) | **Canonical** |
| [MONETIZATION](MONETIZATION.md) | Tharwati+ principles (not activated) | Reference |
| [VISION_GULF](VISION_GULF.md), [STRATEGY_3Y](STRATEGY_3Y.md), [ROADMAP_2027](ROADMAP_2027.md), [TRANSFORMATION_PLAN](TRANSFORMATION_PLAN.md), [`ROADMAP.md`](../ROADMAP.md), [`TASKS.md`](../TASKS.md) | Earlier strategy and plans | Historical |
| [COMPETITIVE_ANALYSIS](COMPETITIVE_ANALYSIS.md), [COMPETITORS_LOCAL](COMPETITORS_LOCAL.md), [ARC_FEASIBILITY](ARC_FEASIBILITY.md), [BEHAVIORAL_STUDY](BEHAVIORAL_STUDY.md) | Research inputs | Historical (research) |
| [PROMPT_INVESTING](PROMPT_INVESTING.md), [PROMPT_UPGRADE](PROMPT_UPGRADE.md) | Prompts used to brief earlier work | Historical |

## 3. Engineering

| Document | Purpose | Status |
|---|---|---|
| [SYSTEM_ARCHITECTURE](SYSTEM_ARCHITECTURE.md) | Layers, state, navigation, build variants, target shape | **Canonical** (supersedes root `ARCHITECTURE.md`) |
| [DATABASE_ARCHITECTURE](DATABASE_ARCHITECTURE.md) | Schema v3, invariants, proposed additive v4 | **Canonical** |
| [FINANCIAL_ENGINE_SPEC](FINANCIAL_ENGINE_SPEC.md) | Money rules M1–M7, rounding, catalogue | **Canonical** |
| [FINANCIAL_PRECISION_REVIEW](FINANCIAL_PRECISION_REVIEW.md) | Phase 0 audit of every money computation | **Canonical** |
| [FINANCE_FORMULAS](FINANCE_FORMULAS.md) | Formula derivations and reference values | Reference |
| [ANALYTICS](ANALYTICS.md) | Analytics and smart-feature formulas (Arabic) | Reference |
| [API_SPECIFICATION](API_SPECIFICATION.md) | Internal contracts, ports, deep links, backup format | **Canonical** |
| [AI_ARCHITECTURE](AI_ARCHITECTURE.md) | On-device, explainable intelligence | **Canonical** |
| [CODE_QUALITY_PLAN](CODE_QUALITY_PLAN.md) | Lint setup, findings, modularization plan | **Canonical** |
| [FOUNDATION_STABILIZATION](FOUNDATION_STABILIZATION.md) | Git safety, checks, Flutter isolation | **Canonical** |
| [PERFORMANCE_REVIEW](PERFORMANCE_REVIEW.md) | 31-criteria performance review | Reference |
| [`ARCHITECTURE.md`](../ARCHITECTURE.md) | Flutter v0.1 architecture | Historical |

## 4. Security, privacy and quality

| Document | Purpose | Status |
|---|---|---|
| [SECURITY_ARCHITECTURE](SECURITY_ARCHITECTURE.md) | Threat model T1–T13, controls, planned S1–S7 | **Canonical** |
| [THARWATI_AUDIT](THARWATI_AUDIT.md) | Findings F-01 to F-15 (IDs still cited) | Reference |
| [THARWATI_TECHNICAL_AUDIT](THARWATI_TECHNICAL_AUDIT.md) | Master audit (Dec 2026): architecture, findings T-1..T-10 | Current |
| [THARWATI_REFACTORING_PLAN](THARWATI_REFACTORING_PLAN.md) | Done and next refactors (SDK upgrade first) | Current |
| [THARWATI_FINANCIAL_INTEGRITY](THARWATI_FINANCIAL_INTEGRITY.md) | Money rules in code and their tests | Current |
| [THARWATI_SECURITY_AUDIT](THARWATI_SECURITY_AUDIT.md) | Controls, risks S-1..S-5, N/A by design | Current |
| [THARWATI_UX_IMPROVEMENTS](THARWATI_UX_IMPROVEMENTS.md) | Screen scores, done and remaining UX work | Current |
| [THARWATI_TEST_REPORT](THARWATI_TEST_REPORT.md) | Actual check results | Current |
| [THARWATI_RELEASE_CHECKLIST](THARWATI_RELEASE_CHECKLIST.md) | v1 scope, blockers, owner items | Current |
| [THARWATI_CHANGELOG](THARWATI_CHANGELOG.md) | Changes in the audit batch | Current |
| [THARWATI_COMPETITOR_RESEARCH](THARWATI_COMPETITOR_RESEARCH.md) | Six competitors: praise, complaints, principles taken | Current |
| [THARWATI_DESIGN_SYSTEM](THARWATI_DESIGN_SYSTEM.md) | Tokens, type, components, rules (light + dark) | Current |
| [THARWATI_UX_BENCHMARK](THARWATI_UX_BENCHMARK.md) | Core tasks vs competitor patterns | Current |
| [THARWATI_SCREEN_AUDIT](THARWATI_SCREEN_AUDIT.md) | Screen scores on 10 criteria, before/after | Current |
| [THARWATI_VISUAL_TEST_REPORT](THARWATI_VISUAL_TEST_REPORT.md) | 256-shot sweep: widths, RTL/LTR, light/dark | Current |
| [THARWATI_DESIGN_CHANGELOG](THARWATI_DESIGN_CHANGELOG.md) | Design-revolution batch changes | Current |
| [THARWATI_COGNITIVE_UX_RESEARCH](THARWATI_COGNITIVE_UX_RESEARCH.md) | Zero-distraction research: IA, tabs, progressive disclosure, with sources | Current |
| [THARWATI_SCREEN_COMPLEXITY_AUDIT](THARWATI_SCREEN_COMPLEXITY_AUDIT.md) | Diagnostic 0–100 complexity index for 32 routes, before/after D-128…D-136 | Current |
| [THARWATI_NAVIGATION_REDESIGN](THARWATI_NAVIGATION_REDESIGN.md) | Five tabs, the «المزيد» map, the Home order | Current |
| [THARWATI_SIMPLIFICATION_CHANGELOG](THARWATI_SIMPLIFICATION_CHANGELOG.md) | What moved behind which tap, D-128…D-136 | Current |
| [THARWATI_USABILITY_TEST_REPORT](THARWATI_USABILITY_TEST_REPORT.md) | 8 automated task scenarios, before/after (technical only, no participants) | Current |
| [THARWATI_FINAL_UX_ACCEPTANCE](THARWATI_FINAL_UX_ACCEPTANCE.md) | Acceptance criteria, status and open owner decisions | Current |
| [`screenshots/zero-distraction/`](screenshots/zero-distraction/) | Before/after images and raw measurement JSON | Reference |
| [`SECURITY.md`](../SECURITY.md) | Initial v0.1 threat model | Historical |
| [`PRIVACY.md`](../PRIVACY.md), [PRIVACY_POLICY_AR](PRIVACY_POLICY_AR.md) | What data exists and where; public policy draft | Reference |
| [TESTING_STRATEGY](TESTING_STRATEGY.md) | Test layers, gaps, rules | **Canonical** |
| [THARWATI_QA](THARWATI_QA.md) | Device QA checklist (release gate) | Reference |
| [`TESTING.md`](../TESTING.md) | Flutter test instructions | Historical |
| [AUDIT_2030](AUDIT_2030.md), [UX_SCORECARD](UX_SCORECARD.md) | Earlier audits | Historical |

## 5. Design

| Document | Purpose | Status |
|---|---|---|
| [DESIGN_SYSTEM](DESIGN_SYSTEM.md) | Tokens, colour, type, components (Arabic + English summary) | **Canonical** |
| [HOME_SCREEN_TRANSFORMATION_PLAN](HOME_SCREEN_TRANSFORMATION_PLAN.md) | Home screen visual plan: keep / improve / redesign, dark mode, RTL, guardrails | Proposal (awaiting approval) |
| [HOME_COMPONENT_INVENTORY](HOME_COMPONENT_INVENTORY.md) | Prioritized components (P0–P2) for the home plan | Proposal (awaiting approval) |
| [`home-baseline/`](home-baseline/) | Home screenshots of the current code: Arabic/English × light/dark | Reference (baseline) |
| [DESIGN_RESEARCH_2026](DESIGN_RESEARCH_2026.md) | Design research | Reference |
| [COPY_AR](COPY_AR.md) | Arabic marketing copy | Reference |

## 6. Release

| Document | Purpose | Status |
|---|---|---|
| [`RELEASE.md`](../RELEASE.md) | Release process (Expo section current) | Reference |
| [LAUNCH_CHECKLIST](LAUNCH_CHECKLIST.md) | Owner launch steps | Reference |
| [STANDARDS_2027](STANDARDS_2027.md) | Scorecard against Play / App Store requirements, WCAG 2.2, Apple accessibility labels and OWASP MASVS (D-078), with sources and owner actions | **Canonical** |
| [STORE_LISTING](STORE_LISTING.md) | Store texts and form answers (draft) | Reference |
| [EAS_UPDATE](EAS_UPDATE.md) | How EAS updates reach a phone | Reference |
| [CHANGELOG](CHANGELOG.md) | Change log | Reference |
| [`PROJECT_STATUS.md`](../PROJECT_STATUS.md) | Status as of 2026-10-10 (330 tests then) | Historical |

## 7. Decisions

| Document | Purpose | Status |
|---|---|---|
| [`DECISIONS.md`](../DECISIONS.md) | Full decision history D-001 … D-066 | **Canonical** (source of truth) |
| [DECISION_LOG](DECISION_LOG.md) | English ADR index, new ADRs, open owner decisions | **Canonical** |

## Maintenance rule

- A new document is added to this index in the same commit that creates it.
- A document that stops being true is re-labelled **Historical** here, not deleted.
