# Nima sinaldi, nima sinalmadi

## Avtomatik sinovlar: `npm test` (29 ta, hammasi oʻtgan)

Simulyatsiya, holat mashinasi, mukofot, protokol, haqiqiy WebSocket server (ikki oʻyinchi, uzilib qaytish, tez yuborish, soxta xabar) va baza sxemasi (pglite).

## Brauzerda haydab koʻrilgan: `npm run play`, `node tools/online.mjs`

Yurish, sakrash, 1/3-shaxs, raqs, suhbat, oʻrindiqqa oʻtirish, uchta qobiliyat, yiqilish va sherik qutqarishi, menyu, telefon oʻlchami. Ikki alohida brauzer bitta serverda bir-birini toʻgʻri joyda koʻrdi.

## Server yuki: `npm run loadtest` (4 yadroli konteyner, tarmoq kechikishisiz)

| Oʻyinchi | Nusxalar | Bir qadam p50 / p99 (byudjet 33,3 ms) | Har oʻyinchiga trafik | Bitta yadro yuki |
|---|---|---|---|---|
| 60 | 1 | 4,0 / 11,8 ms | 199 KB/s | 17% |
| 150 | 3 | 4,1 / 11,3 ms | 181 KB/s | 34% |

Bular sunʼiy oʻyinchilar, haqiqiy internet emas.

## Sinalmagan

- Haqiqiy video karta va telefonda kadr tezligi: bu muhitda GPU yoʻq.
- Safari va Firefox, geympad, ovoz balansi quloq bilan.
- Yomon internetda onlayn jang, uzoq muddatli ish, ochiq serverda joylashtirish.
