# أذكار الصباح

صفحة HTML واحدة مستقلة: `index.html` (ناتجة عن البناء، لا تُعدَّل مباشرة).

- `src/content.json`: نصوص الأذكار ومصادرها. لإضافة ذكر أضف عنصرًا فيه `n` و`count` و`text` و`source`، والعدد والأقسام والعدادات تُحسب منه.
- `src/page.html`: التصميم والمنطق.
- `python3 scripts/build.py`: يبني `index.html`.
- `python3 -I scripts/verify-quran.py quran.json`: يطابق الآيات مع `dist/quran.json` من حزمة npm ‏`quran-json`.
- `scripts/fonts.py`: يجهّز الخطوط ويصحح رسم التنوين العثماني في Amiri Quran.

**ناقص:** الأذكار من 10 إلى 15 لم تصل نصوصها بعد.
