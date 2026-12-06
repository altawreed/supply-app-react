# نظام التوريد — نسخة React

نسخة React من تطبيق «نظام التوريد»: نفس الواجهة، نفس الصفحات، نفس الحسابات، ونفس بيانات التخزين. أُعيدت كتابة الشيفرة بـ React وVite بدل توليد HTML كنصوص.

## التشغيل

```bash
npm install
npm run dev     # تشغيل محلي
npm run build   # بناء للنشر في dist/
npm test        # اختبارات الحسابات
```

## البنية

```
index.html
src/main.jsx            نقطة الدخول
src/App.jsx             الحالة العامة والتنقل بين الصفحات
src/data.js             التخزين والدوال المساعدة (تواريخ، أرقام، تنسيق)
src/calc.js             حسابات خالصة: الأسعار، توزيع الدفعات FIFO، الأرصدة، فترات التقرير
src/calc.test.js        اختبارات الحسابات (node --test)
src/forms.js            حقول كل نموذج والتحقق منها
src/styles.css          نفس CSS النسخة الأصلية
src/components/         صفحة لكل تبويب ومكوّنات مشتركة
```

## نفس السلوك

- نفس التبويبات: ملخص، توريد، دفعات، العملاء، المزيد (تسويات، مصروفات، أصناف، أسعار، إعدادات، نسخة احتياطية).
- نفس الحسابات: توزيع الدفعات والتسويات على الفواتير من الأقدم، سعر لكل طرف ساري من تاريخه، تحويل العلب إلى كراتين بعدد العلب في الكرتونة، مدة سداد لكل عميل وتواريخ استحقاق وأيام تأخير ومبالغ متأخرة، إجمالي وصافي الربح والهامش، النقدية، تنبيهات 7 أيام، وفلتر الفترة (اليوم/الأسبوع/الشهر/السنة/الكل).
- نفس مفتاح التخزين `sup1` ونفس شكل البيانات، فأي بيانات مُدخلة في النسخة الأصلية تعمل هنا كما هي.
- نفس CSS والوضع الليلي التلقائي واتجاه RTL.
- نفس تأكيد الحذف بخطوتين، ونفس التحقق من الحقول المطلوبة، ونفس النسخ الاحتياطي والاسترجاع اليدوي.

## الموقع

https://supply-app-react.pages.dev

## تحديث الموقع

```
npm run build
npx wrangler pages deploy dist --project-name supply-app-react
```

## تطبيق أندرويد (APK / AAB)

التطبيق غلاف أندرويد مكتوب بـ Kotlin (Capacitor) يفتح واجهة React المبنية داخل WebView،
فالواجهة والمنطق كما هما في المتصفح، والملفات مبنية داخل التطبيق فيعمل بدون إنترنت.

- معرّف التطبيق: `com.altawreed.supply`
- اسم التطبيق على الجهاز: `Supply`
- الهيكل: `android/app/src/main/java/com/altawreed/supply/MainActivity.kt` (Kotlin) و`AppLocale.kt` (يفرض العربية واتجاه RTL)
- minSdk 23، وcompileSdk / targetSdk 36
- الاتصالات HTTPS فقط (`res/xml/network_security_config.xml`)، والاتصال بـ Worker الـ Cloudflare يعمل من داخل التطبيق
- الأيقونات: أيقونة تكيّفية (adaptive) بطبقتَي خلفية وواجهة + نسخ مربعة ومستديرة لكل الكثافات + شاشة بداية

### المتطلبات

- JDK 21
- Android SDK: `platforms;android-36` و`build-tools;36.0.0`
- Node 20 أو أحدث

### أوامر البناء

```bash
npm install
npm run build                 # بناء الواجهة إلى dist/
npx cap sync android          # نسخ الواجهة إلى مشروع أندرويد
cd android
./gradlew assembleRelease     # ينتج APK موقّع
./gradlew bundleRelease       # ينتج AAB موقّع
```

أو من جذر المستودع:

```bash
npm run android:sync
npm run android:apk
npm run android:aab
```

المخرجات:

- `android/app/build/outputs/apk/release/app-release.apk`
- `android/app/build/outputs/bundle/release/app-release.aab`

### التوقيع

ملف المفتاح وكلمات السر **غير موجودة في المستودع** ومستبعدة في `.gitignore`
(`keystore.properties` و`*.jks` و`*.keystore`).

1. ضع ملف المفتاح `supply-release.jks` خارج المستودع (أو في `android/keys/` وهو مستبعد أيضاً).
2. انسخ `android/keystore.properties.example` إلى `android/keystore.properties` واملأ:
   `storeFile` (مسار المفتاح) و`storePassword` و`keyAlias` (`supply`) و`keyPassword`.
3. `./gradlew assembleRelease` يقرأ الملف ويوقّع تلقائياً. لو الملف غير موجود، ينتج البناء APK غير موقّع.

كلمة سر المفتاح والـ alias محفوظان في خزنة Instinct، ونسخة المفتاح عند صاحب المشروع.

### تحديث الواجهة عن بعد (OTA)

الواجهة المدمجة داخل التطبيق هي الأساس، ويعمل التطبيق بدون إنترنت من أول تشغيل.
عند الإقلاع يتحقق التطبيق من `manifest.json` على رابط ثابت، ولو فيه إصدار أحدث:

1. ينزّل الحزمة ويتحقق من بصمة SHA-256 الموجودة في الـ manifest.
2. يطبّقها ويعيد التشغيل على الحزمة الجديدة.
3. لو لم تُقلع الحزمة الجديدة بنجاح، يرجّع المحرّك الحزمة السابقة تلقائياً.
4. لو الرابط غير متاح أو فشل أي خطوة، يتجاهل التحديث ويكمل على الحزمة الحالية بدون أي رسالة خطأ.

الرابط الافتراضي: `https://supply-ota.pages.dev/manifest.json`
(قابل للتغيير وقت البناء بمتغيّر `VITE_OTA_URL`.)

نشر تحديث واجهة جديد:

```bash
npm run build
npm run ota:pack -- 1.0.0-ui.2        # ينتج ota/supply-1.0.0-ui.2.zip + ota/manifest.json
npx wrangler@3 pages deploy ota --project-name supply-ota --branch main
```

`ota:pack` يحسب SHA-256 ويكتبه في `manifest.json`، فالتطبيق يرفض أي حزمة لا تطابق البصمة.
كل تحديث لازم يحمل رقم إصدار جديد، وإلا لن يُطبَّق.
