# Dizaynda yetishmayotgan joylar

Figmadagi chizilgan ekranlar yo‘lovchi ilovasiga va bitta haydovchi ilovasiga (taksi + kuryer) ulangan. Quyidagilar faylda yo‘q. Shogirt bularni o‘zi to‘ldirmasin — avval kadr chizilsin, keyin shu yerga qo‘shilsin.

## Tugma bor, keyingi kadr yo‘q

| Joy | Hozir ilovada | Qanday bo‘lishi kerak |
|---|---|---|
| Kuryer (mijoz) | Qayerdan / qayerga / izoh dan yig‘ilgan oddiy ekran. Alohida kadr yo‘q | Posilka turi, og‘irlik, foto, kim oladi, narx va holatlar alohida kadr bo‘lsin |
| Elektronika, Gullar | Market ro‘yxati uslubida ochiladi | O‘z kategoriyasi: filtr, kartochka, mavjud emas holati |
| Xaritadan tanlash | Tarif ekranidagi chizilgan xaritaga o‘tadi | Markazdagi pin, «shu nuqta», majburiy orientir maydoni |
| Uy / Ish / Qo‘shish | Chiplar ko‘rinadi, bosilmaydi | Saqlangan joylar ro‘yxati, qo‘shish va tahrirlash |
| Parolni o‘zgartirish, favqulodda kontaktlar, xarita uslubi | Sozlamada qator | Har biri alohida ekran |
| Rejalashtirish | Checkout da yozuv bor, sana tanlash yo‘q | Kun va soat tanlash, keyin buyurtmalar ichidagi «Rejalashtirilgan» ga tushishi |
| Chat | Ikonka dizaynda bor, ekran yo‘q | Buyurtma ichida yozishma. Qo‘ng‘iroq esa telefon ilovasiga chiqadi |

## Holatlar

- Internet yo‘q: xarita va tugma qotib qolmasin, «Qayta urinish» chiqsin. Yangi buyurtma oflayn navbatga tushmasin.
- Bo‘sh qidiruv va bo‘sh buyurtmalar.
- Bekor qilish tasdig‘i. Tarixda «Bekor qilindi» yozuvi bor, oyna yo‘q.
- Lokatsiya va bildirishnoma ruxsati: tizim so‘rovining oldidan nima uchun kerakligi.
- Haydovchi oflayn: tugma qo‘yilgan, alohida oflayn kadr yo‘q. Kutish, «yetib keldim» va safar oralig‘idagi alohida ekran ham yo‘q — hozir «Yetib keldim» keyingi qadamga o‘tkazadi.
- Xato holati dizaynda faqat login va kuryer kodi. Qolgan formalar uchun qizil matn shu ikki namuna bo‘yicha.
- Qorong‘i rejim ranglari barcha ekranga token orqali yopishgan. Dizaynda to‘liq qorong‘i kadr faqat client home va haydovchi tun oqimida.
- Sozlamada UZ / RU bor, matnlar o‘zbekcha. Ruscha kadr chizilmaguncha tarjima qo‘shilmaydi.

## Xarita

`Map/City` haqiqiy xarita emas, ko‘cha yozuvli rasm. Ilovadagi xarita shu ko‘rinishda. Pin siljishi, zoom va «joylashuvim» alohida holat sifatida chizilmagan.

Xarita provayderi keyin bitta SDK bilan almashtiriladi. Yo‘l va narx serverda hisoblanadi.

## Ro‘yxatdan o‘tish, 2-qadam

Login telefon va parol so‘raydi. 2-qadamning o‘z matni faylda ochilmagan, shu bois u yerga telefon va parol qo‘yilgan. Agar kadr boshqacha bo‘lsa, shu ekran almashtiriladi.
