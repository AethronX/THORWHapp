# Archived in D-190: الحرية المالية · المبادئ · شخصيتك المالية

Removed from the app (owner's decision: keep only the most useful features now, bring these back in a later update).

**Where the full code is:** git tag `archive/pre-d190-freedom-principles-persona` (the last commit that has everything wired), and the copies in this folder.

## What was removed
- Routes `/freedom`, `/persona`, `/principles` (`src/app/*.tsx`) and their Stack entries / `STACK_PAGES` rows.
- Screens `FreedomScreen`, `PersonaScreen`, `PrinciplesScreen` (+ `principlesText.ts`) — copied under `src/` here.
- Entry points: three «المزيد» rows, three home overview tiles, the weekly review's «سلّم الحرية» link, three guide topics.
- Tests for those screens (`freedomScreen.test.tsx`, the persona and principles flow tests — copies here).

## What was kept on purpose
The domain logic stays and keeps its tests: `domain/freedom.ts`, `domain/persona.ts` (also gives `recordingStreak`, used by the home habit line), `domain/principles.ts` (used by guidance), and all Arabic/English strings. The weekly review still shows the «days of freedom» figure; it just no longer links to a page.

## Restore
1. `git checkout archive/pre-d190-freedom-principles-persona -- expo-app/src/app/{freedom,persona,principles}.tsx expo-app/src/features/wealth/FreedomScreen.tsx expo-app/src/features/analytics/PersonaScreen.tsx expo-app/src/features/invest/{PrinciplesScreen.tsx,principlesText.ts} expo-app/__tests__/freedomScreen.test.tsx`
2. Re-add the three `Stack.Screen`s in `src/app/_layout.tsx`, the three `STACK_PAGES` rows in `ui/components/Screen.tsx`, the guide topics in `ui/guideTopics.ts` and `features/guide/GuideScreen.tsx`.
3. Re-add the More rows (`features/settings/MoreScreen.tsx`), the home tiles (`features/home/Overview.tsx`) and the review link (`features/analytics/ReviewScreen.tsx`) — see `git diff` of the D-190 commit.
4. Paste the two snippets in `__tests__/` back into `screensFlows.test.tsx` and `ui.test.tsx`.
