# DriveUz dizayn tizimi — QAT'IY (barcha ilovalar)

> v1 · majburiy. **Barcha ilovalar — passenger, driver, kuryer, partners — AYNAN shu uslubда qilinadi.** Yandex oilasi: taksi = **Yandex Go**, marketplace = **Yandex Market**. Brend sarig'i Yandex sarig'iga yaqin, shuning uchun tabiiy mos keladi. Rang/typografiya/layout bu yerdan chetga chiqmaydi. Rasmiy aktivlar: `images-for use/` (logo, sariq+grafit, mashina/market ikonlar).

## 1. Ranglar (faqat theme token orqali — komponentда yangi hex YO'Q)

### Light
| Token | Hex | Ishlatilishi |
|---|---|---|
| `primary` | `#FFCE3A` | urg'u / CTA (KAM — hamma joyni bosmaydi) |
| `primaryDeep` | `#8A6D00` | oq fonда sariq-matn (o'qiladi) |
| `primarySoft` | `#FFF6DD` | sariq wash (chip, tanlangan) |
| `btnText` | `#1D1D1F` | **sariq tugмада DOIM qora matn** (oq emas) |
| `graphite` | `#26262A` | ikkilamchi tugma, marshrut (light), manzil pin |
| `bg` | `#FAFAF7` | iliq oq fon (sovuq oq emas) |
| `surface` | `#FFFFFF` | karta/sheet |
| `surfaceAlt` | `#F3F2EC` | yumshoq kulrang maydon (input, placeholder blok) |
| `border` | `#ECEAE2` | yumshoq chegara/divider |
| `ink` | `#1D1D1F` | asosiy matn (yumshoq qora) |
| `muted` | `#6E6E73` | ikkilamchi matn |
| `faint` | `#A9A8AD` | uchinchi / placeholder |
| `success` | `#1FA463` | online/muvaffaqiyat · `error` `#D33138` · `warning` `#E8A400` |

### Dark
`bg #121214 · surface #1C1C1F · surfaceAlt #26262A · border #2E2E33 · ink #F2F2F4 · muted #A0A0A6 · faint #6E6E73 · primary #FFCE3A (matn uchun ham) · primaryDeep #FFCE3A · primarySoft #332A0F`. Sariq tugма baribir qora matnli.

### Map
Marshrut: oq hoshiya `#FFFFFF` 11px + ustidan `#2F7BF0` 6.5px (yoki grafit `#26262A` light / sariq dark), uchlari yumaloq. Pinlar: olish=sariq, manzil=grafit, 48×64 (uch koordinatada). Mashina 56×56, shimolga qaragan, `heading − mapBearing`ga buriladi.

## 2. Typografiya
- **Inter** (`ui/fonts.tsx` `Text`/`TextInput` — RN `Text` import qilinmaydi).
- Shkala: sarlavha 22–26/800, kichik sarlavha 16–18/700, matn 14–15/500, izoh 12–13/600, label 11/700 UPPERCASE +letter-spacing.
- Pul: `som()` helper — `12 000 so'm` (NBSP), `UZS` emas. Raqamlar `tabular-nums`.

## 3. Shakl / masofa
- Radius: karta/sheet **20**, input/tugма **14–16**, kichik chip **10–12**.
- Soya: yumshoq, past opacity — `0 10px 30px -14px rgba(30,30,35,.22)`; kichik `0 2px 10px -4px rgba(30,30,35,.10)`. Dark'да qora.
- Masofa: keng bo'sh joy, gap bilan (per-element margin emas). Teginish nishoni ≥44pt.
- "Hamma narsa karta emas" — border/soya/radius rol bo'yicha, har blokка emas.

## 4. Tugmalar
- **Primary:** `primary` fon + `btnText` (qora) matn, radius 16, balandlik 52–54.
- **Ikkilamchi:** `graphite` fon + oq matn.
- **Tonal:** `surfaceAlt` fon + `ink` matn.
- Sariq ustига OQ matn — TAQIQLANADI (kontrast past).

## 5. Taksi — Yandex Go uslubi
To'liq ekran xarita + yumshoq pastki **sheet** (radius 26, yuqoridan). Sheet: A→B manzil kartasi (olish nuqtasi dot + manzil ulagich), "Qayerga?" qidiruv, **tarif kartalari** (haqiqiy mashina rasmlari, narx+ETA, tanlangani `primarySoft`+`primary` border), to'lov qatori, katta sariq **"Buyurtma berish · narx"** CTA. Haydovchi topilgach: ETA banner + haydovchi kartasi + marshrut. Foydalanuvchi xaritani sursa kuzatish o'chadi (faqat "Markazga" qayta yoqadi).

## 6. Marketplace — Yandex Market uslubi
Toza oq. Qidiruv bar (`surfaceAlt`), aksiya banner (sariq gradient, qora matn), **kategoriya grid** (4 ustun, yumaloq ikon kartalar, real ikonlar), **2-ustunli mahsulot gridi**: `gcard` = rasm (kvadrat) + **narx (800)** + eski narx (chizilган `faint`) + nom (2 qator) + sariq **"Savatga"** tugма. Do'kon sahifasi: header + reyting/yetkazish/vaqt + mahsulot gridi + pastда **savat paneli** (sariq, "N mahsulot · summa →"). Pastки tab-bar: Bosh/Katalog/Savat/Profil.

## 7. QAT'IY qoidalar (agentlar uchun)
1. Rang faqat `theme.tsx` tokenidan. **Komponentда yangi hex YO'Q.** Yangi rang kerak bo'lsa — avval tokenга qo'shiladi.
2. Barcha ilovalar (passenger, driver, kuryer, partners) shu **bir xil tokenlar + patternlarда**. Driver/kuryer ham Yandex Go uslubida (xarita+sheet, sariq CTA, grafit); kuryer buyurtma ekranlari Yandex Market ruhida (karta, yirik tugма).
3. Light **va** dark ikkalasi — faqat token orqali.
4. `Text`/`TextInput` `ui/fonts.tsx` dan; `som()` pul uchun; teginish ≥44pt; kontrast AA (sariqда qora matn).
5. Figma/mock bilan ziddiyat bo'lsa — to'xta, so'ra, o'zingdan to'qima.
6. Har o'zgarishdan keyin: `typecheck`, `lint`, `test`. Rang/komponent qo'shsang, bu hujjatни yangila.

Namuna (mock): DriveUz Soft — Yandex Go taksi + Yandex Market marketplace.
