# OTA — تحديث الواجهة عن بعد

التطبيق (src/ota.js) يقرأ `https://supply-ota.pages.dev/manifest.json` ويقارن `version`
بالحزمة المثبتة، وينزّل `url` ويتحقق من `checksum` (SHA-256) قبل التطبيق.

## إعادة بناء الحزمة ونشرها

```bash
npm install && npm run build          # dist/ = الواجهة المبنية (لازم index.html في الجذر)
rm -f ota/supply-*.zip && (cd dist && zip -qr ../ota/supply-<version>.zip .)
sha256sum ota/supply-<version>.zip    # حط الناتج في manifest.json كـ checksum
stat -c%s ota/supply-<version>.zip    # وحطه كـ size
CLOUDFLARE_API_TOKEN=<token> CLOUDFLARE_ACCOUNT_ID=b777410453465a9f6436839f77697662 \
  npx wrangler@3 pages deploy ota --project-name supply-ota --branch main
```

قواعد:
- الـmanifest والحزمة لازم يترفعوا مع بعض؛ لو الـchecksum مش مطابق للحزمة المنشورة التحديث بيفشل.
- ارفع `version` كل مرة (مثال: `1.0.0-ui.3`) — لو نفس النسخة المثبتة، التطبيق مش هيعمل تحديث.
- ملفات `ota/*.zip` مستثناة من git (.gitignore)؛ الحزمة تُبنى من `dist/`.
- التوكن لازم يكون Pages:Edit على حساب bodda7449 (توكن `supply-ota-pages-deploy` في الـvault).
