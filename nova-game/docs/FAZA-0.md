# NOVA: loyiha asosi (Faza 0)

"NOVA" vaqtinchalik nom. U `shared/config.ts` ichidagi bitta qatorda (`GAME_NAME`) turadi.
Bu hujjat uchta promtni bitta oʻyinga birlashtiradi. Holat belgilari: **[ishlaydi]** hozirgi prototipda bor, **[reja]** hali yoʻq.

## 1. Oʻyin dizayni (GDD) qisqacha

**Bir jumlada:** yorugʻ dengiz boʻyi shahrida yashaysan, doʻstlar topasan, uy va hayot qurasan. Xohlasang, shahar tashqarisida unsurlar bilan jang qilasan.

- **Kim uchun:** 13 yosh va undan katta, talabalar ham. Brauzerda, oʻrnatmasdan. Avval oʻzbekcha, keyin inglizcha.
- **Ustunlar:** (1) sayr qilishning oʻzi yoqimli; (2) odamlar oʻyinning markazi; (3) hayot asosiy, jang ixtiyoriy; (4) halol: qimor, pay-to-win va "bugun kirmasang yoʻqotasan" yoʻq.
- **Uslub:** iliq tosh, yashil va moviy tomlar, anime-realizm oraligʻidagi personajlar. Chibi emas, bolalarcha emas.
- **Jang ohangi:** qon va shafqatsizlik yoʻq. Dushmanlar jonli odam emas, qadimgi mexanizmlar. Yiqilgan oʻyinchi "charchaydi", oʻlmaydi.
- **Pul:** faqat koʻrinish (kiyim, mebel, avtomobil rangi) sotilishi mumkin. Kuch sotilmaydi. Tasodifiy quti yoʻq.

### Uchta promt orasidagi ziddiyatlar va mening qarorim

| Ziddiyat | Qaror |
|---|---|
| "Tinch hayot oʻyini" va "ochiq dunyo PvP" | Dunyo zonalarga boʻlinadi. Shahar, uy, orollar har doim tinch. PvP faqat Forgotten Realms chekkasidagi belgilangan hududda va oʻyinchi oʻzi yoqsa. 18 yoshgacha standart holatda oʻchiq. |
| "Oʻlganda narsa tushadi" va "yosh auditoriya" | Kiyim, qurol, uy, tanga hech qachon tushmaydi. Faqat shu jang hududida yigʻilgan materialning bir qismi (eng koʻpi 20%). |
| "Yuzlab oʻyinchi bir joyda" va brauzer | Bitta shahar nusxasida 60 kishi. Toʻlsa yangi nusxa ochiladi, doʻstlar bitta nusxaga tushadi. |
| "Ultra-real grafika" va zaif telefon | Uslublashgan grafika va 4 daraja sifat. |
| "Hammasini birdan qurish" | Bosqichma-bosqich. Bitta mukammal koʻcha oltita boʻsh hududdan yaxshi. |

## 2. Hududlar xaritasi va dunyo tuzilishi

```
              Mountain Valley (qor, chang'i, kulba)
                         |
 Emerald Valley --- NOVA CITY --- Night District (tungi musiqa, tomlar)
 (ferma, daryo)          |
                   sohil / koʻprik --- Sinov halqasi [ishlaydi]
                         |
                  Paradise Islands ~~~ Forgotten Realms (sarguzasht, jang, PvP chekkasi)
```

- Har hudud alohida yuklanadi. Oʻtish poyezd, kema yoki koʻprik orqali, shu payt yangi hudud yuklab olinadi.
- Uy va xonadon ichi alohida kichik nusxa: mebel koʻp boʻlsa ham shaharni sekinlashtirmaydi.
- **[ishlaydi]** Nova City namunasi: Rezonans maydoni, qahvaxonalar qatori, xiyobon, bogʻ va hovuz, sohil, koʻprik, Sinov halqasi. Taxminan 155 × 210 metr yuriladigan shahar.
- **[reja]** qolgan besh hudud.

## 3. Asosiy oʻyin aylanasi

- **5 daqiqa:** sayr → kimnidir uchratish yoki joy topish → birga nimadir qilish → esdalik.
- **30 daqiqa:** ish yoki mini-oʻyin → tanga → uy, kiyim, avtomobil → doʻstlarni chaqirish.
- **Hafta:** munosabat, hunar darajasi, hudud hikoyasi, mavsumiy bayram. Oʻtib ketgan bayram keyingi yil qaytadi.
- **Ixtiyoriy sarguzasht:** halqa yoki xaroba → unsurlar uygʻunligi → ashyo → uyga bezak yoki qurol koʻrinishi. Jang mukofoti hayot qismiga xizmat qiladi.

## 4. Personaj va kamera

- **Boʻy-bast:** 7–7,5 bosh nisbati, taxminan 1,6–1,75 m, ~90 suyakli VRM skelet, yuz ifodasi, koʻz qisish, soch va kiyim fizikasi.
- **Yaratish [ishlaydi]:** 3 qiyofa, 8 soch rangi, 8 kiyim rangi, 6 koʻz rangi. **[reja]** yuz slayderlari, alohida kiyim qatlamlari, teri rangi.
- **Harakat [ishlaydi]:** sekin yurish, yurish, yugurish, sakrash, chap berish, oʻtirish, raqs. Bir xil kod serverda ham, brauzerda ham ishlaydi.
- **3-shaxs [ishlaydi]:** 1,4–9 m masofa, devorga kirmaydi, jangda oʻzi uzoqlashadi, nishonga qulflanadi.
- **1-shaxs [ishlaydi]:** koʻz balandligida, soya saqlanadi, jangda qoʻl va qurol koʻrinadi. `V` yoki tugma bilan silliq almashadi, tanlov eslab qolinadi.
- Kamera silkinishini oʻchirish, teskari oʻq, koʻrish burchagi va sezgirlik sozlamada.

## 5. Koʻp oʻyinchili arxitektura

```
brauzer --(faqat tugmalar: Input)--> server: Sim.step() 30 Hz --(15 Hz holat, 90 m radius)--> brauzer
```

- **[ishlaydi]** Server yagona hakam: joylashuv, zarar, qobiliyat kutish vaqti, jon, mukofot. Brauzer hech qachon "men shuncha zarar berdim" demaydi.
- **[ishlaydi]** Brauzer oʻz harakatini oldindan hisoblaydi, server javobi bilan solishtiradi. Boshqa odamlar ~130 ms kechikib silliq koʻrinadi.
- **[ishlaydi]** Uzilsa 45 soniya ichida oʻsha tanaga qaytadi. Jang paytida chiqib ketish qutqarmaydi: tana dunyoda qoladi.
- **[ishlaydi]** Xabar formati tekshiruvi, tezlik cheklovi, tez-tez yuborish tezroq yurgizmaydi.
- **[ishlaydi]** "Yakka oʻyin" xuddi shu serverni brauzer ichida ishlatadi, shuning uchun bir mantiq ikki marta yozilmagan.
- **[reja]** Kirish (login), doimiy saqlash, nusxalar orasida koʻchish, Redis orqali doʻstlar holati, chat va moderatsiya.

## 6. Texnologiyalar

| Qatlam | Tanlov | Sabab |
|---|---|---|
| Grafika | TypeScript, Three.js (WebGL2), VRM | brauzerda oʻrnatishsiz, katta ekotizim |
| Interfeys | oddiy HTML/CSS | tez, qulaylik oson |
| Server | Node.js, `ws` | mijoz bilan bitta kod |
| Baza | PostgreSQL | pul va buyum uchun tranzaksiya kerak |
| Kesh | Redis, faqat bir nechta server boʻlganda | hozir ortiqcha |
| Ovoz | WebAudio sintez | yuklab olish 0 KB |

## 7. Maʼlumotlar bazasi

Sxema: `db/migrations/0001_init.sql`. Postgres dvigatelida sinaladi, lekin oʻyin serveri hali unga ulanmagan.

- Guruhlar: hisob, personaj, hamyon va daftar, buyum, uy va mebel, avtomobil, doʻstlik/bloklash/shikoyat, kashfiyot, jang mukofoti, gildiya va hudud, PvP izi, mukofot eʼloni.
- Pul faqat `wallet_apply` orqali oʻzgaradi: takror soʻrov ikki marta toʻlamaydi, qoldiq manfiy boʻlmaydi, har oʻzgarish daftarda qoladi.
- 13 yoshgacha hisobda "hamma bilan chat" bazaning oʻzida taqiqlangan.

## 8. Unumdorlik

- Maqsad: oʻrta noutbukda 1080p/60, oʻrta telefonda 30 kadr. **Bu hali haqiqiy qurilmada oʻlchanmagan.**
- Usullar: bir xil jismlarni birlashtirish va nusxalash, soya chegarasi, ichki aniqlikni avtomatik pasaytirish, 4 sifat, past sifatda soya ikki kadrda bir yangilanadi.
- Yuklab olish: butun prototip ~11 MB, shundan 9 MB toʻrt personaj.
- Sahna yuki (past sifat): maydonda ~350–570 chizish chaqiruvi va ~1–1,7 mln uchburchak, halqada ~170 va ~0,25 mln.
- Server oʻlchovi `docs/SINOV.md` da.

## 9. Bosqichlar

| Faza | Natija | Holat |
|---|---|---|
| 0 | Hujjatlar | tayyor |
| 1 | Shahar namunasi, personaj, kamera, harakat, suv, yorugʻlik | oʻynaladigan prototip |
| 1B | Jang prototipi: 1 personaj, 2 unsur, 3 qobiliyat, 1 reaksiya, 1 dushman, 1 sherik | oʻynaladigan prototip |
| 2 | Kirish va saqlash, sotib olinadigan bitta xonadon, mebel, bitta ish, tanga | keyingi |
| 3 | Doʻstlar, guruh, tayyor iboralar chati, shikoyat va bloklash, ochiq server | |
| 4 | Haydash va bitta avtomobil, Emerald Valley | |
| 5 | 3 mini-oʻyin, uy hayvoni, munosabatlar | |
| 6 | Paradise Islands, Night District, mavsumiy bayram | |
| 7 | Forgotten Realms: 4 ta yangi unsur, guruhli sarguzasht, keyin ixtiyoriy PvP | |
| 8 | Mountain Valley, gildiya hududi, sayqal va ochiq sinov | |

Har fazaning eshigi bitta savol: notanish odam yordamsiz 15 daqiqa oʻynab, yana qaytishni xohlaydimi?

## 10. Asosiy xavflar va halol cheklovlar

1. **Hajm.** Uchta promt birga katta studiyaning bir necha yillik ishi. Qisqartirmasak, hammasi yarim qoladi.
2. **Personajlar.** Tana modellari hozir ochiq litsenziyali VRoid namunalari asosida. Oʻziga xos roster uchun 3D rassom kerak.
3. **Trafik.** 60 kishi bir joyda toʻplansa, har biriga ~200 KB/s ketadi. Mobil internet uchun koʻp, ikkilik format va farqni yuborish kerak.
4. **Yoshlar xavfsizligi.** Ochiq chat moderatsiyasiz ishga tushmaydi. Boshlanishi tayyor iboralar.
5. **PvP zaharlanishi.** Shuning uchun u oxirida, ixtiyoriy va zonali.
6. **Telefon.** Zaif telefonda sahna ogʻir boʻlishi mumkin, haqiqiy qurilmada sinash shart.
7. **Oʻxshashlik.** Mashhur oʻyinlardan nom, personaj, belgi, xarita olinmaydi. Ommaviy chiqishdan oldin nom va savdo belgisi tekshiriladi.
