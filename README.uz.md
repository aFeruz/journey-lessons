# journey-lessons (oʻzbekcha)

Claude Code plugin: Claude loyihangizda qilgan ishdan **dars** yasaydi.

Claude biror narsani qurib yoki tuzatib bergach (koʻpincha auto mode'da), kod ishlaydi — lekin *nega* ishlashini bilmasligingiz mumkin. Plugin ish tugagach Claude'dan shu sessiya boʻyicha dars yozishni soʻraydi:

- **Hikoya**: qanday qarorlar qabul qilindi va nega, qanday muammolar chiqdi (belgisi → sababi → yechimi), natija qanday tekshirildi.
- **Mavzular**: oʻzgarish ortidagi tushunchalar, sizning kodingiz misolida.
- **Mashqlar**: variantli savollar (nega? / muammo / tekshiruv / *agar shunday boʻlsa nima qilardingiz?* / tushuncha), tartiblash va incident-vaziyatlar.
- **Soʻzlar**: ishdagi inglizcha atamalar tarjimasi bilan.

Har bir dars `.journey.json` fayl va **oʻzi yetarli HTML quiz sahifasi** sifatida saqlanadi (internetsiz ishlaydi, progress brauzerda). Xohlasangiz [Journey](https://voxy.uz) ilovasiga ham yuboriladi.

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
| `output_dir` | `~/journey-lessons` | dars fayllari va HTML sahifalar papkasi |
| `auto_trigger` | `true` | ish tugagach darsni oʻzi yozsin |
| `min_files` | `3` | nechta fayl oʻzgarganda avtomatik dars |
| `journey_url` | boʻsh | Journey serveringiz (masalan `https://voxy.uz`); boʻsh = faqat kompyuterda |
| `journey_token` | boʻsh | Journey → Sozlamalar → Claude plugin dagi `jl_…` token (tizim keychain'ida saqlanadi) |

## Ishlatish

- **Avtomatik**: sessiyada kamida `min_files` ta fayl oʻzgarsa, Claude ishni tugatishdan oldin dars yozadi. Shu sessiyada ishni davom ettirsangiz, keyingi dars oʻsha faylni yangilaydi.
- **Qoʻlda**: `/journey-lessons:lesson [nimaga eʼtibor]`
- **Terminalda tezkor quiz**: `/journey-lessons:quiz [pack id]` — oxirgi darsdan 5 tagacha savol.
- Toʻliq dars: brauzerda `~/journey-lessons/<id>.html`.

## Loyiha sozlamalari

Loyiha ildizida `.journey-lessons.json`:

| Kalit | Natija |
|---|---|
| `"enabled": false` | bu loyihada avtomatik dars yoʻq (qoʻlda soʻrash mumkin) |
| `"upload": false` | darslar faqat kompyuterda qoladi (maxfiy ish uchun) |
| `"language": "ru"` | shu loyiha uchun til |

## Maxfiylik

- `journey_url` va `journey_token` sozlanmaguncha hech narsa kompyuterdan chiqmaydi; sozlansa — faqat oʻsha serverga yuboriladi.
- Validator secret'ga oʻxshagan narsali darsni rad etadi (private key, token, parol, `user:pass@` URL). Claude'ga placeholder ishlatish va kodni qisqa keltirish buyurilgan.
- Plugin hech qanday telemetriya yigʻmaydi.

## Eslatmalar

- Bu mustaqil plugin: uni Anthropic yaratmagan, tasdiqlamagan va qoʻllab-quvvatlamaydi. "Claude" va "Claude Code" — Anthropic savdo belgilari, bu yerda faqat plugin nima bilan ishlashini aytish uchun ishlatilgan.
- Dars yozish Claude uchun qoʻshimcha ish, shuning uchun u sizning Claude limitingizdan sarflanadi: kichik vazifada dars vazifaning oʻzicha vaqt olishi mumkin. Avtomatik darsni `auto_trigger` bilan oʻchiring, `min_files` ni oshiring yoki loyihani `.journey-lessons.json` bilan oʻchiring.

## Litsenziya

MIT
