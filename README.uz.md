# journey-lessons (oʻzbekcha)

Claude Code plugin: Claude loyihangizda qilgan ishdan **dars** yasaydi.

Claude biror narsani qurib yoki tuzatib bergach (koʻpincha auto mode'da), kod ishlaydi — lekin *nega* ishlashini bilmasligingiz mumkin. Plugin ish tugagach Claude'dan shu sessiya boʻyicha dars yozishni soʻraydi:

- **Hikoya**: qanday qarorlar qabul qilindi va nega, qanday muammolar chiqdi (belgisi → sababi → yechimi), natija qanday tekshirildi.
- **Mavzular**: oʻzgarish ortidagi tushunchalar, sizning kodingiz misolida.
- **Mashqlar**: variantli savollar (nega? / muammo / tekshiruv / *agar shunday boʻlsa nima qilardingiz?* / tushuncha), tartiblash, incident-vaziyatlar va ishda haqiqatan tuzatilgan xatodan yasalgan "xatoni toping" mashqi.
- **Soʻzlar**: ishdagi inglizcha atamalar tarjimasi bilan.
- **Intervyu**: shu ish sodda inglizchada, ovoz chiqarib aytsa boʻladigan qisqa STAR hikoya koʻrinishida; intervyuer beradigan qoʻshimcha savollar va namuna javoblar bilan.

Har bir dars `.journey.json` fayl va **oʻzi yetarli HTML quiz sahifasi** sifatida saqlanadi (internetsiz ishlaydi, progress brauzerda). [Journey](https://voxy.uz) ilovasidan olingan kalit berilsa, dars oʻrniga **faqat sizning Journey ilovangiz ocha oladigan shifrlangan `.journey` fayl** boʻlib saqlanadi. Plugin internetga hech narsa yubormaydi.

Til: **oʻzbekcha** (standart), **ruscha** yoki **inglizcha**. Savollar har doim sodda inglizchada ham beriladi — intervyudagidek.

## Oʻrnatish

Kerak: Claude Code va Node.js 18+.

```text
/plugin marketplace add aFeruz/journey-lessons
/plugin install journey-lessons@journey-lessons
```

Claude Code'ni qayta ishga tushiring (yoki `/reload-plugins`). Sozlamalar: `/plugin configure journey-lessons@journey-lessons`.

| Sozlama | Standart | Maʼnosi |
|---|---|---|
| `language` | `uz` | `uz`, `ru` yoki `en` |
| `output_dir` | `~/journey-lessons` | darslar saqlanadigan papka |
| `auto_trigger` | `true` | ish tugagach darsni oʻzi yozsin |
| `min_files` | `3` | nechta fayl oʻzgarganda avtomatik dars |
| `ask_first` | `false` | Claude ish tugagach "dars yozaymi?" deb soʻraydi va faqat "ha" desangiz yozadi |
| `think_first` | `false` | Claude ishni boshlashdan oldin *siz* qanday yechishingizni soʻraydi, oxirida rejangizni oʻzi qilgani bilan solishtiradi |
| `lesson_size` | `full` | `full`: 8–20 savol; `short`: 5–6 savol, tezroq va arzonroq |
| `writer_model` | `main` | `sonnet` yoki `haiku`: asosiy model faktlarni yigʻadi, darsni arzonroq model yozadi |
| `journey_key` | boʻsh | Journey → Sozlamalar → Claude plugin dagi `jlk1_…` kalit; berilsa — darslar faqat Journey uchun shifrlanadi |
| `neutral_names` | `false` | shifrlangan dars `lesson-<kod>.journey` deb nomlanadi: fayl nomi ishingiz haqida hech narsa aytmaydi |

## Ishlatish

- **Avtomatik**: sessiyada kamida `min_files` ta fayl oʻzgarsa, Claude ishni tugatishdan oldin dars yozadi. Shu sessiyada ishni davom ettirsangiz, keyingi dars oʻsha faylni yangilaydi.
- **Qoʻlda**: `/journey-lessons:lesson [nimaga eʼtibor]`
- **Git tarixidan**: `/journey-lessons:lesson --since <commit>` — oʻsha nuqtadan keyingi commit'lar boʻyicha dars: plugin'siz qilingan ish yoki boshqa odamning pull request'i.
- **Mavjud kod haqida**: `/journey-lessons:explore <yoʻl>` — papka, modul yoki funksiya qanday ishlashi haqida dars. Yangi kirgan loyihangizda foydali.
- **Soxta intervyu**: `/journey-lessons:interview [nimaga eʼtibor]` — shu ish boʻyicha inglizcha beshta intervyu savoli, bittadan. Har javobdan keyin mazmun va ingliz tili boʻyicha alohida baho, oʻz javobingizning tuzatilgan varianti va namuna javob.
- **Terminalda tezkor quiz**: `/journey-lessons:quiz [pack id]` — oxirgi darsdan 5 tagacha savol.
- Toʻliq dars: brauzerda `~/journey-lessons/<id>.html`; kalit berilgan boʻlsa — `~/journey-lessons/<id>.journey` faylini Journey'da oching (pastga qarang).

### Narxi

Dars — Claude uchun qoʻshimcha ish. Sinovimizda kichik vazifa uchun katta model yozgan `full` dars taxminan $2 va 8 daqiqa oldi; oʻsha vazifada `lesson_size: short` + `writer_model: haiku` taxminan $1,10 va 3,5 daqiqa. `ask_first` bilan har safar oʻzingiz hal qilasiz.

## Loyiha sozlamalari

Loyiha ildizida `.journey-lessons.json`:

| Kalit | Natija |
|---|---|
| `"enabled": false` | bu loyihada avtomatik dars yoʻq (qoʻlda soʻrash mumkin) |
| `"language": "ru"` | shu loyiha uchun til |

## Journey uchun shifrlangan darslar

Journey ilovasi kalit juftligini yaratadi. Ochiq yarmi — plugin'ga beriladigan `jlk1_…` kalit; yopiq yarmi Journey'dan chiqmaydi. Har bir dars yangi bir martalik kalit bilan shifrlanadi (ECDH P-256 → HKDF-SHA-256 → AES-256-GCM, WebCrypto), shuning uchun:

- `.journey` faylni faqat oʻsha kalitli Journey ilovasi ochadi; plugin ham uni qayta oʻqiy olmaydi;
- shifrlangan fayl saqlangach, Claude yozgan ochiq fayl oʻchiriladi, HTML sahifa yaratilmaydi;
- oʻzgartirilgan yoki buzilgan fayl ochilmaydi.

Quiz va intervyu buyruqlari shifrlangan darsni oʻqiy olmaydi: ular shu suhbatda yozilgan dars yoki repozitoriyning oʻzi boʻyicha ishlaydi.

Faylni Journey'ga olib kirish:

- **Kompyuter (Chrome yoki Edge)**: Journey → "Loyiha darslari" → Import → "papkani ulash" bilan dars papkasini bir marta koʻrsating. Journey ochiq turganda yangi va yangilangan darslar oʻzi import boʻladi.
- **Telefon (Journey ilovasi 2.8+)**: `.journey` faylni telefonga yuboring (Telegram, Drive — farqi yoʻq) va ustiga bosing yoki Journey'ga "Ulashish" qiling. `output_dir` ni bulutli disk papkasiga qoʻysangiz, fayllar telefonda oʻzi paydo boʻladi; ular shifrlangan, `neutral_names` esa loyiha nomini ham yashiradi.

### Zaif mavzular

Dars papkasi ulangan boʻlsa, Journey unga `journey-focus.json` yozadi: eng yomon javob berayotgan mavzularingiz nomi va ballari, boshqa hech narsa. Plugin uni oʻqiydi (hech qachon yozmaydi) va vazifa shu mavzulardan biriga haqiqatan tegsa, Claude'dan unga bir-ikkita qoʻshimcha savol soʻraydi. Oʻchirish uchun faylni oʻchirib tashlang.

## Maxfiylik

- Plugin internetga hech qanday soʻrov yubormaydi: darslar faqat `output_dir` ga saqlanadi.
- Claude Code suhbat tarixini kompyuteringizda oʻzi saqlaydi, dars esa shu suhbatda yoziladi.
- `journey-focus.json` (ixtiyoriy, uni Journey yozadi) maʼlumot sifatida oʻqiladi: Claude'ga undan faqat tozalangan mavzu nomlari va sonlar yetib boradi.
- Validator secret'ga oʻxshagan narsali darsni rad etadi (private key, token, parol, `user:pass@` URL). Claude'ga placeholder ishlatish va kodni qisqa keltirish buyurilgan.
- Plugin hech qanday telemetriya yigʻmaydi.

## Eslatmalar

- Bu mustaqil plugin: uni Anthropic yaratmagan, tasdiqlamagan va qoʻllab-quvvatlamaydi. "Claude" va "Claude Code" — Anthropic savdo belgilari, bu yerda faqat plugin nima bilan ishlashini aytish uchun ishlatilgan.
- Dars yozish Claude uchun qoʻshimcha ish, shuning uchun u sizning Claude limitingizdan sarflanadi: kichik vazifada dars vazifaning oʻzicha vaqt olishi mumkin. `lesson_size` va `writer_model` bilan arzonlashtiring, `ask_first` bilan har safar oʻzingiz hal qiling, avtomatik darsni `auto_trigger` bilan oʻchiring, `min_files` ni oshiring yoki loyihani `.journey-lessons.json` bilan oʻchiring.
- "Xatoni toping" mashqlari Journey 2.8 va undan yangisida ochiladi; eski Journey bunday mashqli darsni rad etadi. HTML sahifa ularni har doim koʻrsatadi.

## Litsenziya

MIT
