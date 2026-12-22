# DriveUz: Cursor bilan ishlash bo'yicha qo'llanma

## 1. Tayyorgarlik (bir marta)
1. Cursor'da **File → Open Folder** orqali `D:\www\Projects\zoomer` ni oching (alohida `driver` yoki `passenger` ni emas, butun papkani).
2. **Settings → Rules → User** bo'limiga umumiy qoidalar qo'yilgan bo'lishi kerak (S.I.A bergan matn).
3. Loyiha qoidalari `AGENTS.md` fayllarida turibdi, Cursor ularni o'zi o'qiydi:
   - `AGENTS.md` (ildiz): arxitektura, kontrakt, umumiy qoidalar
   - `passenger/`, `driver/`, `partners/`, `taksiadmin/` ichidagi `AGENTS.md`: har bir ilovaning qoidalari
4. Yordamchi hujjatlar `docs/` papkasida:
   - `roadmap.md`: 26 ta qadam, har birida Cursor uchun tayyor prompt bor
   - `store-readiness.md`: App Store va Google Play tekshiruvi uchun ro'yxat
   - `staging-vs-contract.md`: backend dasturchiga beriladigan farqlar ro'yxati
   - `code-audit.md`: kod tahlili
5. API kontrakti `contract/` papkasida (0.5.0-draft): `openapi.yaml`, `asyncapi.yaml`. Haqiqat manbai shu.
6. Model: **Auto emas**, kuchli model tanlang. Katta qadamlarni **Plan** rejimida boshlang.

## 2. Har bir qadam qanday bajariladi
1. `docs/roadmap.md` dan navbatdagi qadamni oching (tartib bilan: P0-00 → P0-13 → P1 → P2).
2. Git'da yangi branch oching: `git checkout -b p0-01-clean-android`.
3. Cursor'da **yangi Agent chat** oching (har bir qadamga alohida chat).
4. Qadamdagi "Prompt" blokini o'zgartirmasdan joylashtiring, uning oxiriga quyidagini qo'shing:

```
Read the root AGENTS.md and the app's AGENTS.md first.
Start with a short plan, wait for my OK, then implement.
At the end run lint, typecheck and tests and show me the results.
```

5. Cursor rejani ko'rsatadi, uni o'qib "OK" deysiz, keyin u kodni yozadi.
6. Natijani tekshiring: qadamda yozilgan "Verify" buyruqlari, ilovani ishga tushirib ko'rish.
7. Hammasi ishlasa, commit qiling va branch'ni `main` ga qo'shing. Keyin navbatdagi qadamga o'ting.

## 3. Muhim qoidalar
- Bitta chatda bitta qadam. Chat uzayib ketsa, yangisini oching.
- Cursor yangi kutubxona qo'shmoqchi bo'lsa yoki `git push`, `reset --hard`, fayllarni o'chirish kabi narsalarni so'rasa, avval o'ylab, keyin ruxsat bering.
- Figma dizayni uchun Figma'dagi frame havolasini promptga qo'shing: Cursor Figma MCP orqali o'lchamlarni aniq oladi.
- Backend hali tayyor bo'lmagan joylarda kod `TODO(staging-drift: ...)` belgisi bilan qoladi, bu normal holat.
- `backend-secrets.env`, `figma-token.env` va keystore fayllar hech qachon git'ga tushmasligi kerak.

## 4. Birinchi navbatdagi qadamlar
| Qadam | Nima qiladi |
|---|---|
| P0-00 | AGENTS.md o'rnatish (bajarilgan) |
| P0-01 | `android/` keshlarini git'dan olib tashlash (~330 MB) |
| P0-02 | Lint, typecheck, test va CI |
| P0-03 | EAS projectId: push ishlashi uchun |
| P0-04 | Release keystore: debug kalitdan qutulish |
| P0-11, P0-12 | Haydovchida MapLibre va fon geolokatsiyasi (Kotlin) |
| P0-13 | Ruxsat matnlari va akkauntni o'chirish ekrani |

## 5. Hali sizning qaroringiz kerak
- Ilova ID'lari (`uz.driveuz.passenger`, `uz.driveuz.driver`, `uz.driveuz.partners` taklif qilingan). Play'ga birinchi yuklashdan keyin ularni o'zgartirib bo'lmaydi, shuning uchun P0-03 dan oldin hal qiling.
- Google Play akkaunti: shaxsiy yoki kompaniya nomiga.
- Ma'lumotlarni saqlash muddati: yurist tasdiqlashi kerak.
