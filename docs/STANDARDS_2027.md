# بطاقة ثروتي أمام معايير تقييم التطبيقات (2026–2027)

**التاريخ:** 2026-12-07. **القرار:** D-078.

## ما المقصود بـ«معايير 2027»

لا توجد وثيقة واحدة اسمها «معيار 2027». التطبيق يُقيَّم بثلاثة أشياء:

1. **متطلبات المتجرين.** إلزامية ولها مواعيد: Google Play وApp Store.
2. **أطر الجودة العالمية.**
   - إمكانية الوصول: WCAG 2.2 AA.
   - ملصقات إمكانية الوصول في App Store.
   - أمن تطبيقات الجوال: OWASP MASVS v2.1.
   - دليل جودة تطبيقات Android.
3. **مؤشرات التشغيل بعد الإطلاق.** Android vitals: الأعطال وحالات عدم الاستجابة.

كل بند أدناه مأخوذ من مصدر رسمي مذكور في آخر الوثيقة. لم يُفترض شيء.

**الرموز:**

| الرمز | المعنى |
|---|---|
| ✅ | مستوفى، ومثبت باختبار آلي في المستودع |
| 🔧 | كان ناقصًا وأُصلح في D-078 |
| 📱 | لا يُتحقق منه إلا على جهاز أو بنسخة مبنية |
| 👤 | إجراء أو قرار للمالك في لوحة المتجر |
| ⚠️ | فجوة معروفة لم تُغلق بعد، وسببها مذكور |

## 1. Google Play

| المتطلب | الموعد | حال ثروتي | الدليل |
|---|---|---|---|
| التطبيقات الجديدة والتحديثات تستهدف Android 16 (API 36) | 31 أغسطس 2026 | ✅ Expo 57 يبني على API 36 | `storeReadiness.test.tsx` يقرأ إصدار الأدوات |
| استهداف API 37 | أغسطس 2027، بحسب **خطة** معلنة في مدوّنة Android | يأتي مع ترقية Expo لاحقة | — |
| لا يُقفل الاتجاه ولا الحجم على الشاشات الكبيرة. Android 16 يتجاهل القفل عند API 36، ولن يُسمح بالاستثناء عند API 37 | مع API 36 و37 | ✅ الاتجاه غير مقفل، والأجهزة اللوحية مدعومة. 🔧 على الشاشة العريضة يتوقف المحتوى عند عرض قراءة مريح (720) ويتوسّط بدل أن يمتد | اختباران: إعدادات التطبيق، وعرض الشاشة |
| دعم صفحات الذاكرة 16 KB | من 1 فبراير 2027 تُمنع التحديثات غير الداعمة | 📱 React Native يدعمه منذ 0.77. المكتبات الأصلية هنا تضبط محاذاة 16 KB في ملفات بنائها: sqlite وexpo-modules-core وreanimated وworklets وscreens. التحقق النهائي يكون على أول ملف AAB | انظر «فحص 16 KB» أدناه |
| العرض من حافة إلى حافة (لا استثناء منه في Android 16) | مع API 36 | 📱 Expo 57 يعمل بهذا الوضع. تُراجع المساحات الآمنة على جهاز | — |
| إيماءة الرجوع التنبّؤية | — | ✅ مفعّلة | اختبار |
| Android vitals: حد السوء 1.09% للأعطال و0.47% لعدم الاستجابة، يوميًا على مدى 28 يومًا | بعد الإطلاق | 🔧 شاشة هادئة بدل إغلاق التطبيق إذا فشل رسم شاشة. 📱 الأرقام لا تُقاس إلا بعد الإطلاق. Play يقيسها بلا أي SDK في التطبيق | `crash.tsx` واختباره |
| نموذج «أمان البيانات» | قبل النشر | 👤 الإجابة الصادقة: لا جمع ولا مشاركة. التطبيق بلا اتصال بالشبكة | — |
| إقرار «الميزات المالية» | مطلوب من **كل** تطبيق على Play، حتى في الاختبار المغلق | 👤 يختار المالك الفئة من النموذج. ثروتي لا يقدّم حسابات بنكية ولا قروضًا ولا مدفوعات ولا نصائح استثمار | — |
| دليل الجودة الأساسي: كل عنصر موصوف، والوضع الداكن، ولمس لا يقل عن 48dp | — | ✅ `MIN_TAP = 48`، والوضع الداكن موجود. 🔧 اختبار جديد يفحص وصف كل عنصر في ٢٦ شاشة | `accessibility.test.tsx` |

### فحص 16 KB (على أول ملف APK أو AAB، كما في وثيقة Android الرسمية)

```sh
zipalign -c -P 16 -v 4 APK_NAME.apk          # يجب أن ينتهي بـ "Verification successful"
check_elf_alignment.sh APK_NAME.apk          # كل مكتبات arm64-v8a يجب أن تكون ALIGNED
```

أو من Play Console، في «مستكشف حِزم التطبيق».

## 2. App Store

| المتطلب | الموعد | حال ثروتي |
|---|---|---|
| البناء بـ SDK iOS 26 / Xcode 26 | منذ 28 أبريل 2026 | ✅ Expo 57 يتطلب Xcode 26.4 أو أحدث |
| دورة حياة UIScene إلزامية عند البناء بـ SDK iOS 27، وإلا لا يعمل التطبيق (Apple TN3187) | مع iOS 27. موعد إلزام Xcode 27 **لم تُعلنه Apple بعد** | 👤📱 Expo 57.0.23 أضاف خيار `ios.enableSceneSupport` في `expo-build-properties`. تفعيله يضيف إضافة إعدادات، ويُختبر على جهاز. **يحتاج إذنك** |
| ملف خصوصية التطبيق (PrivacyInfo) | منذ مايو 2024 | 🔧 أُضيف إلى `app.json`: لا تتبّع، ولا نطاقات تتبّع، ولا بيانات مجمّعة، مع أسباب كل واجهة حساسة. الاختبار يفشل إن أضافت مكتبة جديدة واجهة غير مصرّح بها |
| ملصق الخصوصية في صفحة المتجر | قبل النشر | 👤 «لا تُجمع بيانات» (Data Not Collected) |
| أسئلة التصنيف العمري الجديدة (13+ و16+ و18+) | انتهت مهلتها في 31 يناير 2026 | 👤 تُجاب في App Store Connect قبل أول إرسال |
| تصريح التشفير | — | ✅ `usesNonExemptEncryption: false` |

### ملصقات إمكانية الوصول في App Store

القاعدة عند Apple: لا يُعلن عن ميزة إلا إذا أمكن إنجاز **كل المهام الشائعة** في التطبيق بها.

| الميزة | الحال | الدليل والملاحظة |
|---|---|---|
| VoiceOver | ✅ على مستوى الكود. 📱 تبقى تجربة كاملة على جهاز | كل زر وحقل ومفتاح في ٢٦ شاشة له دور واسم يُقرأ |
| Voice Control | 📱 مرجّح | الأسماء موجودة، وهي ما يُنادى به العنصر |
| نص أكبر (200% فأكثر) | ✅ الحد مضبوط على 200% بالضبط (`maxFontSizeMultiplier={2}`). 📱 تُراجع التخطيطات بهذا الحجم | `components.tsx` |
| الواجهة الداكنة | ✅ | فاتح وداكن وتلقائي |
| التمييز بغير اللون | 📱 تحتاج مراجعة يدوية | الحالات المهمة مكتوبة نصًّا، لكن لم يُفحص كل رسم بياني |
| تباين كافٍ | ✅ الألوان تحقق AA في الوضعين، والاختبارات تثبت ذلك. ⚠️ لا يستجيب التطبيق بعدُ لإعداد «زيادة التباين» في النظام | `designSystem.test.ts` و`indicators.test.tsx` و`glass.test.tsx` |
| تقليل الحركة | ✅ | `useReducedMotion` في كل الحركات |
| ترجمة الفيديو والوصف الصوتي | لا ينطبق | لا فيديو ولا صوت في التطبيق |

## 3. إمكانية الوصول: WCAG 2.2 AA (وقانون الإتاحة الأوروبي)

- قانون الإتاحة الأوروبي نافذ منذ 28 يونيو 2025 على الخدمات المصرفية للمستهلك.
  - ثروتي ليس بنكًا، فقد لا يشمله القانون نفسه.
  - مع ذلك نعتمد WCAG 2.2 AA حدًّا أدنى لنا.
  - مصادر تذكر أن EN 301 549 v4.1.1 نُشر في سبتمبر 2026 وأدخل WCAG 2.2، ومصادر أخرى ما زالت تذكر 2.1. المصادر غير متّفقة هنا.

| المعيار | الحال |
|---|---|
| 1.4.3 تباين النص، و1.4.11 تباين المكوّنات | ✅ اختبارات تباين في الوضعين |
| 1.4.4 تكبير النص حتى 200% | ✅ |
| 1.3.4 الاتجاه | ✅ غير مقفل |
| 2.3.3 حركة التفاعل | ✅ تقليل الحركة محترم |
| 2.5.7 حركات السحب | ✅ لا شيء في التطبيق يتطلب السحب وحده |
| 2.5.8 حجم الهدف (24 على الأقل) | ✅ عندنا 48. الاختبار الجديد يرفض أي عنصر بحجم معلن أصغر من 24 |
| 3.3.8 مصادقة لا تعتمد على الذاكرة | ✅ القفل ببصمة الوجه أو الإصبع، مع رمز الجهاز بديلًا. لا ألغاز ولا كلمة مرور خاصة بالتطبيق |
| 4.1.2 الاسم والدور والقيمة | 🔧✅ اختبار جديد على ٢٦ شاشة بالمسارات الحقيقية |
| 2.4.11 التركيز غير المحجوب | 📱 يُراجع بلوحة مفاتيح أو بالتحكم بالمفاتيح |

## 4. الأمن والخصوصية: OWASP MASVS v2.1 (المستوى الأساسي)

| البند | الحال |
|---|---|
| STORAGE: تخزين البيانات الحساسة | ⚠️ البيانات في SQLite على الجهاز، تحميها حماية ملفات النظام فقط. التشفير الكامل (SQLCipher) هو القرار المفتوح O-2، وفيه مكتبة أصلية تحتاج إذنك |
| STORAGE: منع التسرّب | ✅ لا نسخ سحابي (`allowBackup: false`)، وغطاء خصوصية في مبدّل التطبيقات عند تفعيل القفل. ⚠️ منع لقطة الشاشة في Android (`FLAG_SECURE`) جزء من O-2 |
| CRYPTO | لا ينطبق: لا تشفير مكتوب يدويًا |
| AUTH: المصادقة المحلية | ✅ عبر واجهة النظام (`expo-local-authentication`) |
| NETWORK | ✅ لا اتصال بالشبكة في الإنتاج (`checkAutomatically: NEVER`، ولا `fetch` في الكود) |
| PLATFORM: واجهة آمنة | ✅ إخفاء المبالغ بزر العين |
| CODE: نظام حديث | ✅ API 36 وiOS 26 SDK |
| CODE: مكوّنات بلا ثغرات معروفة | 🔧 فحص `npm audit` في CI للتقرير فقط. النتيجة اليوم: 39 تنبيهًا (1 حرج و7 مرتفعة)، وأغلبها في أدوات البناء على جهاز المطوّر، لا في التطبيق. الوحيد الذي يصل إلى التطبيق: `query-string` / `decode-uri-component` داخل expo-router. أثره تعليق التطبيق برابط مصنوع خصيصًا. إصلاحه في expo-router 58، أي ترقية Expo SDK 58 👤 |
| CODE: التحقق من المدخلات | ✅ اختبارات لمحلّل رسائل البنك والروابط |
| PRIVACY 1–4: تقليل البيانات، وعدم التعريف، والشفافية، وتحكّم المستخدم | ✅ لا أذونات حساسة سوى المصادقة الحيوية، وأذونات التخزين محظورة صراحة. لا معرّفات. ملف خصوصية صادق. تصدير نسخة احتياطية، وحذف كامل بيد المستخدم |

## 5. ما تغيّر في D-078

1. **`__tests__/accessibility.test.tsx` (جديد):**
   - يفتح ٢٦ شاشة بالمسارات الحقيقية وقاعدة SQLite.
   - يرفض أي عنصر قابل للضغط بلا دور أو بلا اسم يُقرأ.
   - يرفض أي حقل أو مفتاح بلا تسمية، وأي هدف معلن أصغر من 24.
   - لا يمكن أن ينجح فارغًا: يجب أن يفحص أكثر من مئة عنصر.
   - جُرّب بإفساد متعمَّد، فالتقط الخطأ.
2. **`__tests__/storeReadiness.test.tsx` (جديد):**
   - ملف الخصوصية يغطي كل واجهة حساسة تعلنها أي مكتبة مثبتة.
   - إعدادات Android: الرجوع التنبّؤي، ومنع النسخ السحابي، والاتجاه، وAPI 36.
   - شاشة العطل.
3. **شاشة عطل هادئة (`src/ui/crash.tsx`):**
   - تظهر إذا فشل رسم أي شاشة، بالعربية والإنجليزية، مع زر «حاول مرة أخرى».
   - لا تعرض تفاصيل الخطأ خارج التطوير.
   - لا تلمس البيانات.
4. **عرض قراءة على الأجهزة اللوحية:** كل الشاشات تتوقف عند 720 وتتوسّط. على الهاتف لا تغيير.
5. **ملف الخصوصية لـ iOS** في `app.json`.
6. **فحص الاعتماديات في CI** للتقرير فقط، مثل اللنت.
7. **إصلاح خلل قديم:** `designSystem.test.tsx` لم يكن يمرّ على فحص الأنواع، لأن `designSystem.test.ts` يحمل الاسم نفسه. أُعيدت تسميته `designRules.test.tsx`. أُضيف `__tests__/helpers/node.d.ts` لأنواع Node القليلة التي تقرأ بها الاختبارات الملفات، دون إدخال أنواع Node كلها على كود التطبيق.

## 6. ما ينتظر المالك (بالترتيب)

1. **إقرار «الميزات المالية» ونموذج «أمان البيانات»** في Play Console عند إنشاء التطبيق.
2. **في App Store Connect:** ملصق الخصوصية «لا تُجمع بيانات»، وأسئلة التصنيف العمري.
3. **أول نسخة AAB:** فحص 16 KB، قبل 1 فبراير 2027.
4. **إذن بإضافة `expo-build-properties`** لتفعيل UIScene، قبل أن تُلزم Apple بـ Xcode 27. أو ترقية Expo SDK 58، وهي تصلح أيضًا ثغرة الروابط في expo-router.
5. **O-2:** تشفير القاعدة، ومنع لقطة الشاشة في Android.
6. **تجربة على جهاز:** VoiceOver وTalkBack، والنص بحجم 200%، والعرض من حافة إلى حافة.

## المصادر

- **Google Play / Android:**
  - [Target API level requirements (Play Console Help)](https://support.google.com/googleplay/android-developer/answer/11926878)
  - [Meet Google Play's target API level requirement](https://developer.android.com/google/play/requirements/target-sdk)
  - [Support 16 KB page sizes](https://developer.android.com/guide/practices/page-sizes)
  - [Android 16 behavior changes](https://developer.android.com/about/versions/16/behavior-changes-16)
  - [Orientation and resizability changes in Android 16](https://android-developers.googleblog.com/2025/01/orientation-and-resizability-changes-in-android-16.html)
  - [Android vitals](https://developer.android.com/google/play/vitals)
  - [Core app quality guidelines](https://developer.android.com/docs/quality-guidelines/core-app-quality)
  - [Financial features declaration](https://support.google.com/googleplay/android-developer/answer/13849271)
- **Apple:**
  - [Upcoming requirements](https://developer.apple.com/news/upcoming-requirements/)
  - [TN3187: Migrating to the UIKit scene-based life cycle](https://developer.apple.com/documentation/technotes/tn3187-migrating-to-the-uikit-scene-based-life-cycle)
  - [Age rating updates](https://developer.apple.com/news/?id=ks775ehf)
  - [Overview of Accessibility Nutrition Labels](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels)
  - [Privacy manifest files](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files)
- **Expo / React Native:**
  - [Expo SDK 57 reference](https://docs.expo.dev/versions/v57.0.0)
  - [Expo SDK 57 changelog](https://expo.dev/changelog/sdk-57)
  - [Apple privacy manifests in Expo](https://docs.expo.dev/guides/apple-privacy/)
  - [React Native 0.77](https://reactnative.dev/blog/2025/01/21/version-0.77)
- **إمكانية الوصول:**
  - [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
  - [EAA and financial services (Level Access)](https://www.levelaccess.com/blog/online-banking-accessibility-what-eaa-compliance-means-for-banks/)
- **الأمن:**
  - [OWASP MASVS](https://github.com/OWASP/masvs)
  - [MASVS-PRIVACY](https://mas.owasp.org/checklists/MASVS-PRIVACY)
