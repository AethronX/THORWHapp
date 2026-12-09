# تحديثات EAS: كيف تصل إلى الهاتف فعلًا

> **تصحيح D-137 (٩ ديسمبر ٢٠٢٦):** Expo Go **يفتح** تحديث EAS بشرط واحد: أن يكون `runtimeVersion` هو إصدار SDK
> (`exposdk:58.0.0`). أما `fingerprint`، الموجود في `app.json` للبناءات المثبّتة، فلا يفتحه Expo Go. لذلك:
> سكربت `npm run expo-go:update` يرفع نسخة بـ`exposdk`، وتبقى البناءات المثبّتة على `fingerprint`.

## Expo Go، رابط دائم، بلا كمبيوتر شغّال (الطريقة الحالية)

**مرة واحدة على اللابتوب:**

```bash
git clone https://github.com/AethronX/THORWHapp.git   # أو: git pull إذا موجود
cd THORWHapp
git checkout claude/great-brown-kz81yw
cd expo-app
npm install
npx eas-cli@latest login          # حسابك أنت
npx eas-cli@latest init           # يكتب projectId في app.json
git add app.json
git commit -m "EAS project id"
```

**كل تحديث:**

```bash
git pull
npm install
npm run expo-go:update -- "وصف التحديث"
```

- **الرابط:** يطبع الأمر رابطًا ورمز QR. الرابط **نفسه كل مرة**، وكل رفع يستبدل ما يشير إليه بأحدث نسخة:

  ```
  exp://u.expo.dev/<projectId>?channel-name=expo-go&runtime-version=exposdk:58.0.0
  ```

- **على الهاتف:** امسح الرمز بالكاميرا، أو افتح الرابط من الهاتف، فيفتح في Expo Go.
- **iPhone:** سجّل الدخول في Expo Go بنفس حساب Expo.
- **بعد الإغلاق:** التحديث على خوادم Expo، فيبقى يعمل بعد إغلاق اللابتوب وعلى أي شبكة.
- **التحديث القادم:** أغلق Expo Go تمامًا وافتحه، أو افتح الرابط مرة ثانية.

**حدود:**
- Expo Go يدعم آخر SDK فقط. إذا حدّث Expo Go إلى SDK أحدث من التطبيق، يتوقف الرابط حتى نرقّي SDK.
- ما يحتاج بناءً خاصًا (الأيقونة، شاشة البداية، الإشعارات الفعلية) لا يظهر في Expo Go.

## البناءات المثبّتة (development / preview)

## الصورة الكاملة

| ما تريده | ما تحتاجه مرة واحدة | بعدها كل تحديث |
|---|---|---|
| معاينة فورية بلا تثبيت | لا شيء | `npx expo start` + QR في Expo Go |
| **EAS على أندرويد** | `eas build -p android --profile development` ← ملف APK تثبّته | `eas update --branch development` |
| **EAS على iPhone** | حساب Apple Developer **مدفوع** (٩٩ $/سنة) ثم `eas build -p ios --profile development` | `eas update --branch development` |

ما دام الـbuild مثبّتًا، تصل التحديثات **بلا إعادة بناء** ما دمت لم تغيّر مكتبة أصلية (native) ولا إصدار SDK.

## الخطوات بالترتيب (مرة واحدة)

```bash
git fetch && git reset --hard origin/claude/great-brown-kz81yw
cd expo-app && npm install

npx eas-cli@latest login          # حسابك أنت
npx eas-cli@latest init           # يكتب extra.eas.projectId في app.json — لا تحذفه
```

> **مهم:** `eas init` يكتب `projectId` في `app.json` على جهازك. لا تنفّذ `git reset --hard` بعدها،
> وإلا مُسح المعرّف ولم يعرف التطبيق من أين يسحب التحديثات. احفظه بـ`git add app.json` ثم `git commit` (كل أمر في سطر).

ثم ابنِ نسخة مرة واحدة:

```bash
npx eas-cli@latest build -p android --profile development   # مجاني
# أو، بعد تفعيل حساب Apple المدفوع:
npx eas-cli@latest build -p ios --profile development
```

ثبّت الملف الناتج على الجهاز من الرابط الذي يعطيك إياه EAS. من الآن فصاعدًا:

```bash
npx eas-cli@latest update --branch development --message "وصف التغيير"
```

أغلق التطبيق وافتحه — يسحب التحديث عند الإقلاع (`checkAutomatically: ON_LOAD` في نسخ الاختبار فقط).

## لماذا نسخة الإنتاج لا تتحدّث تلقائيًّا
النسخة المنشورة للمستخدمين تُبقي `checkAutomatically: NEVER` (في `app.json`) حتى يبقى الوعد صحيحًا:
**التطبيق لا يتصل بالإنترنت ولا يرسل بياناتك**. سياسة الخصوصية مبنية على هذا، فلا تغيّره دون تحديثها.

## أخطاء شائعة
- **«لم يتحدث» مع Expo Go** ← تأكد أنك رفعت بـ`npm run expo-go:update` (لا `eas update` مباشرة)، وأغلق Expo Go تمامًا ثم افتحه.
- **التحديث لا يصل إلى البناء المثبّت** ← تأكد أن `--branch` مرتبط بالقناة `channel` نفسها في `eas.json`،
  وأن `app.json` ما زال يحمل `extra.eas.projectId`.
- **غيّرت مكتبة أصلية أو إصدار SDK** ← التحديث لا يكفي، أعد البناء.
