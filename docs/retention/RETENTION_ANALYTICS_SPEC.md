# RETENTION_ANALYTICS_SPEC — تعريفات ثابتة وأحداث تحترم الخصوصية

## 1. تعريفات الاحتفاظ (ثابتة، لا تتغير بين التقارير)
- **مستخدم نشط في يوم:** فتح التطبيق ووصل إلى شاشة داخلية (حدث `app_opened`) في ذلك اليوم المحلي.
- **Cohort:** يوم التثبيت/أول فتح (`cohort_day`). لا يُخلط مستخدمون جدد بقدامى: كل تحليل احتفاظ يكون لكل cohort على حدة.
- **Return Retention (Classic) Dn:** نسبة أفراد الـcohort النشطين **في اليوم n بالضبط** (n = 1, 7, 14, 30, 60, 90).
- **Rolling (Unbounded) Retention Dn:** نسبة أفراد الـcohort النشطين **في اليوم n أو بعده**.
- كل تقرير يذكر النوع صراحة. الافتراضي في اللوحة: Return.
- **DAU / WAU / MAU:** مستخدمون فريدون نشطون في يوم / 7 أيام / 30 يومًا متتالية.
- **Stickiness:** DAU ÷ MAU (متوسط 30 يومًا).
- **Churn (شهري):** من كانوا نشطين في الشهر m وغير نشطين في m+1 ÷ نشطي m.
- **Onboarding completion:** وصل إلى الرئيسية ÷ بدأ Onboarding.
- **Time to First Value (TTFV):** من `onboarding_started` إلى أول ظهور لرقم «متاح لك اليوم» مبني على دخل مسجّل، أو أول مصروف — أيهما أسبق. الوسيط لا المتوسط.
- **Notification engagement:** `notification_opened` ÷ `notification_received` لكل نوع.

## 2. الأحداث
`registration_*` غير موجودة لأن التطبيق بلا حسابات؛ تُستبدل بـ`onboarding_*`.

| الحدث | متى | خصائص مسموحة |
|---|---|---|
| app_opened | فتح من الخلفية/بارد | — |
| onboarding_started | أول شاشة تعريف | — |
| onboarding_completed | الوصول للرئيسية أول مرة | skipped_steps (عدد) |
| salary_setup_completed | أول دخل محفوظ | — |
| budget_created | ميزانية جديدة | source: plan/manual |
| expense_added | حفظ مصروف | source: keypad/text/sms/quick |
| daily_allowance_viewed | ظهور «متاح لك اليوم» بقيمة | — |
| financial_insight_viewed | فتح «ليش هذا الرقم؟» أو بطاقة Feed | kind |
| assistant_used | سؤال للمساعد | intent (afford/top/compare…) — **لا نص السؤال** |
| goal_created / goal_progress_updated | هدف جديد / إيداع | milestone (25/50/75/100) |
| weekly_review_viewed | فتح المراجعة | — |
| monthly_report_viewed | فتح التقرير | — |
| notification_received / notification_opened | إشعار محلي | type |
| subscription_started / subscription_cancelled | بعد D5 فقط | period |

### خصائص عامة غير حساسة
`app_version`, `platform` (ios/android), `locale`, `country` (من إعداد المستخدم، ليس موقعًا)، `cohort_day`.
**Acquisition source / Campaign ID:** تُقرأ من تقارير المتاجر (L0) لا من التطبيق — لا SDK إسناد.
**City:** لا نجمعها. مسقط/الرياض/دبي ≈ عُمان/السعودية/الإمارات (تقريب موثّق).

### ممنوع قطعيًا (اختبار آلي يمنع)
قيمة الراتب، الأرصدة، المبالغ، الملاحظات، أسماء الأهداف أو التصنيفات المكتوبة، نص أسئلة المساعد، معرّفات الجهاز أو الإعلانات، الطوابع الزمنية الدقيقة (اليوم فقط).

## 3. الطبقات
- **L0 (الآن):** Play Console (User acquisition, Retained installers, Vitals) وApp Store Connect (App Analytics: Retention, Sources, Campaigns للمستخدمين الموافقين). تعطي Retention حسب الدولة والمنصة والمصدر دون أي كود.
- **L1 (منفذ، D-081):** `src/domain/events.ts` — عدّادات يومية لكل حدث + أول وقت حدوث، في إعداد `usage_events` على الجهاز (120 يومًا). بلا خصائص (`props`) في هذه المرحلة. يُحذف مع حذف البيانات، ويُضمَّن في النسخة الاحتياطية التي يصدّرها المستخدم فقط. `notification_received` و`monthly_report_viewed` و`registration_*` و`subscription_*` غير مسجلة بعد (لا مصدر لها حاليًا).
- **L2 (يتطلب D2):** عدّادات يومية مجمعة واختيارية: `{day, app_version, platform, country, counts{event:n}}` بلا معرّف؛ تُرسل لخادم يملكه المالك؛ شاشة موافقة واضحة ويمكن سحبها.

## 4. واجهة الكود (المنفذة: `controller.track(name)`؛ المقترحة لـL2 أدناه)
```ts
interface Analytics { track(name: EventName, props?: SafeProps): void }
// الافتراضي: LocalAnalytics (L1). NoopAnalytics في الاختبارات.
// SafeProps = Record<string, string | number> بمفاتيح من قائمة بيضاء؛ أي مفتاح آخر يُرمى في التطوير.
```
