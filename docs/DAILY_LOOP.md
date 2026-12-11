# The daily loop — why someone opens Tharwati every day (D-192)

Audience: everyone aged 18–45. One loop, two voices: the younger half wants a small win and something to show; the older half wants calm and control. Both get the same mechanic; only the lines differ.

## The loop (cue → action → reward → investment)
1. **Cue** — a real event, never a fake one: the learned logging time (D-118), the day before payday, a bill due tomorrow, the weekly review day.
2. **Action** — under ten seconds: one tap on a category, or «لم أصرف شيئاً».
3. **Reward** — the day *counts*: today's stamp fills with a pop and a light haptic, and one **true** line appears («صرفت اليوم أقل من متوسطك بـ …», «٦ من آخر ٧ أيام محسوبة»). Which line appears depends on the person's own records, so it is a variable reward that cannot lie.
4. **Investment** — the streak and the stamps are the stored value; the next step is always close («باقي ٣ للوصول إلى ٧ أيام»).

## Why it feels good without being a trap
- **Endowed progress:** the ladder starts at 3 days, then 7, 14, 30, 60, 100, 200, 365. The first step is a day away, the later ones are rare.
- **Forgiveness:** «nothing spent» counts as a day, and a missed day is an empty stamp, never a warning, a red colour or a lost-streak sound.
- **No fake urgency, no countdowns, no shaming** — the rules of `MONETIZATION.md` apply here too. Notifications stay opt-in and quiet.
- **Honest numbers only:** an insight line is shown only when it is true; with too little history it says nothing.

## Marketing layer (what makes people bring others)
- **A share card with no money on it** (exists since D-157 for 7/14/30/60/100): «٣٠ يوماً أعرف فيها وين تروح فلوسي». Safe to post, nothing private.
- **7-day challenge with a friend** (to build): a share link carrying only «7 days, you in?». No accounts, no server: both people count their own days; the link is the invitation.
- **Season ladder:** month badges («شهر كامل») and a yearly «سنة وعي مالي», collectable and shareable.
- **Payday ritual:** the day the salary lands the app says one calm sentence about what is left for the month; people screenshot calm.
- **Tone per age (copy only):** 18–25 → playful and short («يومك انحسب 🔥»); 26–45 → steady and reassuring («يومك مسجّل، وأنت مرتاح»).

## Built now (D-192)
`domain/dailyLoop.ts` (stamps, ladder, truthful insight) and `features/home/WeekStamps.tsx` on Home under the quick-add row, Arabic and English, with tests.

## Not built yet (needs a decision or design)
Month badges, payday sentence, per-age copy variants. (Built since: the image share card for every step, D-194; the full-screen celebration at each step, D-199; the 7-day challenge with friends and the personal record, D-200.) Measure first: D1/D7/D30 retention and «days counted per active week» (`METRICS.md`) before adding more.
