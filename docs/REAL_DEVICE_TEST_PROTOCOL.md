# Real-device and user-testing protocol

Nothing below has been run. Every row is **not yet evidenced**. Record results (device, OS, build id, date, tester, pass/fail, screenshot) in a copy of this table; do not mark a row passed without a record.

## Devices
Minimum: one low-end Android (≤ 3 GB RAM, Android 10–11), one current Android, one iPhone (current iOS), one iPad or tablet. Both Arabic (RTL) and English (LTR) on each; light and dark.

## Technical checks
| ID | Check | Pass criteria |
|---|---|---|
| D-1 | Cold start to usable home | ≤ 2.5 s on the low-end Android, no blank flash |
| D-2 | Scroll the full home (balanced + full layouts) | no visible dropped frames; blur surfaces do not stutter (profile with the platform GPU tools) |
| D-3 | Blur/animation off-ramp | with "reduce motion/transparency" enabled the UI stays legible and fast |
| D-4 | RTL/LTR switch | no clipped text, mirrored icons correct, FAB on the physical side |
| D-5 | Dynamic type at largest size | no overlap; money figures never truncate |
| D-6 | TalkBack / VoiceOver, full first-use journey | every control reachable and named; money read with currency |
| D-7 | Biometric lock | lock after background; cancel path; no data visible in the app switcher |
| D-8 | Notifications | permission asked in context, not at launch; delivered at the chosen time; tap opens the right page |
| D-9 | Backup → delete → restore | identical totals before/after; corrupt file refused without touching data |
| D-10 | Airplane mode, whole app | everything works offline |
| D-11 | Interrupted restore (kill app mid-restore) | previous data intact |
| D-12 | Low storage | clear error, no corruption |
| D-13 | Update from the previous build | data preserved (migration) |
| D-14 | Production Android build (EAS) and iOS build | installs, launches, no red screens (this protocol cannot be run from the dev container) |

## Usability sessions (5–8 participants, 18–40, Arabic speakers, mixed students/employees)
Think-aloud, no coaching. Tasks and measures:
1. Install → first meaningful figure on screen. **Target ≤ 90 s.** Record time and where they hesitate.
2. Record a coffee purchase from the keyboard, then from a pasted bank SMS. Record taps and errors.
3. «How much can I spend today?» — ask them to say the number and what it means. **Misreading = defect**; compare with the three figures on screen (available to spend, today's limit, cycle remaining).
4. Find settings; switch dark mode; customize the home; come back.
5. Set a budget; add a goal.
6. Back up and restore.
After: SUS questionnaire, "would you recommend" (0–10), one thing that confused them. Next-day and day-7 return check (self-reported) for retention hypotheses.

## Metrics (local only, already logged on device; collect by export with consent)
Onboarding completion, time to first transaction, first-week active days. No analytics are sent anywhere.
