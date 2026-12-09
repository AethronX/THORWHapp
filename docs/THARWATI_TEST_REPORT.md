# ثروتي — تقرير الاختبارات

التاريخ: ٩ ديسمبر ٢٠٢٦ · بعد D-123. كل النتائج من تشغيل فعلي في بيئة Linux.

## النتائج

| الفحص | الأمر | النتيجة الفعلية |
|---|---|---|
| الأنواع | `npx tsc --noEmit` | ✅ بلا أخطاء |
| Lint | `npx eslint . --max-warnings 0` | ✅ 0 أخطاء، 0 تحذيرات |
| الاختبارات | `npx jest` | ✅ **54 ملفًا، 823 اختبارًا، كلها ناجحة** |
| ثغرات الحزم المشحونة | `npm audit --omit=dev` | ⚠️ 28 (25 متوسطة، 3 عالية، 0 حرجة). كانت 37 (1 حرجة، 7 عالية) |
| ثغرات كل الحزم | `npm audit` | ⚠️ 31 (27 متوسطة، 4 عالية) |

لم يُعطَّل أي اختبار ولم يُتخطَّ.

## التغطية حسب المجال (ملفات الاختبار)

- **المال والدقة:** `precision`، `moneyProperties`، `financeEngine`، `ledger`، `wealth`، `carryOver`، `dst`، `safeToSpend`.
- **البيانات:** `data`، `dataV2` (ترحيل v1→v2→v3)، `backup`، `restore`.
- **المنطق:** `forecast`، `guidance`، `insights`، `analytics`، `habit`، `feed`، `ask`، `persona`، `principles`، `freedom`، `moneyMachine`، `smsParse`، `search`، `smart`، `weeklyReview`، `notifyPlan`، `events`.
- **الواجهة والتدفقات:** `ui` (محمي)، `screensFlows`، `screensCleanup`، `accessibility`، `designRules`، `designSystem`، `chips`، `fab`، `glass`، `indicators`، `bankSms`، `freedomScreen`، `weeklyReviewScreen`، `selectiveState`.
- **البنية والمتجر:** `structure` (الطبقات)، `arch`، `storeReadiness`، `voice` (كلمات ممنوعة)، `perf`.

## الجديد في هذه الدفعة

- `financial integrity (D-121)`: تأكيد الدخل المكرر. الحفظ لا يتم إلا بعد الموافقة.
- `analytics trend (D-122)`: لا رسم فارغ للمستخدم الجديد، والرسم يعود مع شهرين من البيانات.
- `invest calculators page (D-123)`: الحاسبات في صفحة مستقلة بعنوانها وزر الرجوع، والاستثمار يفتحها. `ui.test.tsx` عُدّل بإذن المالك: نفس التحققات، والمسار عبر الصفحة الجديدة.

## ما لم يُختبر (يحتاج جهازًا)

- E2E على iOS وAndroid حقيقيين (Detox/Maestro غير مُعدّ).
- الأداء الفعلي: زمن الإقلاع، والإطارات، والذاكرة.
- Face ID والبصمة، والإشعارات المحلية، والمشاركة، وقارئ الشاشة.
- الترقية من نسخة قديمة مثبّتة على جهاز. الترحيل نفسه مختبر في Jest.
