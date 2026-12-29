---
paths:
  - "passenger/src/**/*.{ts,tsx}"
  - "driver/src/**/*.{ts,tsx}"
  - "partners/**/src/**/*.{ts,tsx}"
---

# Dizayn — QAT'IY (barcha ilovalar bir xil)

To'liq spetsifikatsiya: [design-system.md](../../docs/design-system.md). Uni O'QIB chiq, so'ng amal qil. Ko'rinish/rang/layout o'zgartirсang — avval o'sha hujjatga qara, chetга chiqma.

- **Uslub bitta:** taksi = **Yandex Go** (to'liq xarita + yumshoq pastki sheet, sariq CTA, grafit), marketplace = **Yandex Market** (toza oq, 2-ustunli mahsulot gridi, "Savatga" sariq tugма). Driver va kuryer ham AYNAN shu — o'zingdan boshqa uslub to'qima.
- **Rang faqat `theme.tsx` tokenidan.** Komponentда yangi hex YO'Q. Sariq `#FFCE3A` — kam, urg'u/CTA uchun; fon iliq oq `#FAFAF7`; soya yumshoq; radius yirik (karta 20).
- **Sariq tugмада DOIM qora matn** (`#1D1D1F`) — oq matn TAQIQ (kontrast past).
- Light **va** dark — ikkalasi token orqali ishlasin.
- `Text`/`TextInput` `ui/fonts.tsx` dan (Inter). Pul `som()` bilan. Teginish ≥44pt. Kontrast AA.
- Rasmiy aktivlar `images-for use/` dan (logo, mashina/market ikonlar) — o'zingdan ikon/rang o'ylab topma.
- Dizayn subyektiv o'zgarishini keng tatbiq qilishdan oldin mock/token taklif qil, bosh model tasdiqласин.
- Har o'zgarishdan keyin ilova papkasida `typecheck`, `lint`, `test`. Rang/komponent qo'shsang — design-system.md ни yangila.
