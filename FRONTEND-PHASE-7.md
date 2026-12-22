# Frontend uchun: yangi API'lar (2026-12-17)

Server: `https://api.driveuz.uz` · Swagger: `https://api.driveuz.uz/docs`
Eski so'rovlar o'zgarmagan, hammasi oldingidek ishlaydi.

## 1. Xarita (MapLibre, SDK'siz)

`GET /v1/geo/map-manifest?type=default|satellite|hybrid&theme=light|dark` — login shart emas.

Javob: `provider, type, theme, styleUrl, tiles[{id,type,url,tileSize,maxZoom}], glyphs, attribution, minZoom, maxZoom, styles[{type,theme,styleUrl}]`

```js
const m = await (await fetch('https://api.driveuz.uz/v1/geo/map-manifest')).json();
new maplibregl.Map({ container: 'map', style: m.styleUrl, center: [68.8249, 40.2753], zoom: 14,
                     minZoom: m.minZoom, maxZoom: m.maxZoom });
```

- MapLibre'da `center` tartibi `[lon, lat]`.
- `styleUrl` ni kodga yozib qo'ymang, har safar manifestdan oling. Yarrow kaliti kerak emas.
- `attribution` matnini xaritada ko'rsating.
- 503 `GEO_UNAVAILABLE`: xarita vaqtincha yo'q, keyinroq qayta urining. 429: `Retry-After` ni kuting.

## 2. Marshrut qadamlari

`GET /v1/geo/route?from=lat,lon&to=lat,lon` javobiga `steps` qo'shildi:
`[{instruction, maneuver|null, street|null, distanceM, durationS}]`

`instruction` o'zbekcha tayyor matn. Taxminiy marshrutda (masalan, Toshkent) `steps: []` keladi.

## 3. Mijoz: Ekonom / Komfort / Biznes

`POST /v1/fares/estimate/classes`

```json
{"serviceType":"taxi","from":{"lat":40.2753,"lon":68.8249},"to":{"lat":40.2660,"lon":68.8130}}
```

Javob: `{classes:[{rideClass, name{uz,ru,en}, sortOrder, vehicleClasses, estimate}]}`. `estimate` ichida:
- `price`, `breakdown[]`, `distanceM`, `durationS`, `approx`
- `quoteId` (5 daqiqa amal qiladi): buyurtma shu bilan beriladi, `POST /v1/orders {type:"taxi", quoteId, paymentMethod}`
- `terms {includedKm, includedMin, freeWaitMin, waitPerMin, cancelFee}`
- `surge {coefficientBp}`: faqat talab oshganda keladi. `13000` = ×1.3

Klass ro'yxatini kodga yozib qo'ymang, admin yangi klass qo'shishi mumkin. Limit: 60 soniyada 10 so'rov.

Bitta klass uchun: `POST /v1/fares/estimate` ga ixtiyoriy `rideClass` qo'shing. Klass yo'q yoki o'chiq bo'lsa 422 `SERVICE_NOT_AVAILABLE`.

Buyurtmada `rideClass`, `cancelFee` va `finalBreakdown` (pullik kutish bo'lsa `waiting` qatori) bo'lishi mumkin. Qiymat bo'lmasa, maydon kelmaydi.

## 4. Admin panel

O'qish: admin token. Yozish: `POST /v1/ops/auth/step-up` dan olingan token (5 daqiqa). Har bir POST'da `Idempotency-Key` header majburiy.

| Amal | Endpoint |
|---|---|
| Klasslar ro'yxati | `GET /v1/ops/catalog/ride-classes?regionId=` |
| Klass qo'shish | `POST /v1/ops/catalog/ride-classes` |
| Klassni o'zgartirish, yoqish, o'chirish | `PUT /v1/ops/catalog/ride-classes/{id}` |
| Narxlar ro'yxati | `GET /v1/ops/catalog/tariffs?regionId=&rideClassId=` |
| Narx qo'shish | `POST /v1/ops/catalog/tariffs` |
| Narxni o'zgartirish | `PUT /v1/ops/catalog/tariffs/{id}` |
| Koeffitsientlar ro'yxati | `GET /v1/ops/catalog/surge-rules?regionId=` |
| Koeffitsient qo'shish | `POST /v1/ops/catalog/surge-rules` |
| Koeffitsientni o'zgartirish, o'chirish | `PUT /v1/ops/catalog/surge-rules/{id}` |

- Klass: `serviceTypeId, code, name{uz,ru,en}, vehicleClasses[], acceptsHigherClasses, sortOrder, enabled`. PUT'da `serviceTypeId` va `code` yuborilmaydi, `version` majburiy.
- Narx: `kind, matrix, base, perKm, perMin, minFare, night, holidays, holidayBp, rounding, includedKm, includedMin, freeWaitMin, waitPerMin, cancelFee`; POST'da yana `serviceTypeId, rideClassId`.
- **Narx PUT'ida barcha maydonlarni yuboring:** `includedKm, includedMin, freeWaitMin, waitPerMin, cancelFee` tashlab ketilsa, 0 bo'lib qoladi.
- **Narx PUT'idan keyin yangi versiya va yangi `id` ochiladi**, javobdagi `id` ni saqlang.
- Koeffitsient: `serviceTypeId, rideClassId (ixtiyoriy), coefficientBp 10000..50000, validFrom, validTo (ko'pi bilan 7 kun), enabled, note`. PUT'da `version` majburiy.
- 409 `VERSION_CONFLICT` (klass, koeffitsient) yoki `CONFIG_CONFLICT` (narx): ma'lumotni qayta o'qib, yana yuboring. 409 `RIDE_CLASS_EXISTS`: bunday kod bor.

**Hozircha `waitPerMin` va `cancelFee` ni 0 qoldiring:** haydovchining mijozga yaqinligi hali tekshirilmaydi.
