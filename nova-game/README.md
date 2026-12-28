# NOVA (vaqtinchalik nom)

Brauzerda oʻynaladigan 3D hayot oʻyini prototipi. Node.js 22 yoki yangiroq kerak.

```bash
npm install
```
```bash
npm start
```

`http://localhost:8787` ni ochib, ikki oynada "Onlayn kirish"ni bossangiz, ikki oʻyinchi uchrashadi.

| Buyruq | Vazifa |
|---|---|
| `npm run dev` | ishlab chiqish rejimi (5173 va 8787) |
| `npm test` | avtomatik sinovlar |
| `npm run loadtest -- 60 15` | 60 sunʼiy oʻyinchi, 15 soniya |
| `npm run play -- URL PAPKA walk` | brauzerda ssenariy (walk, social, fight, menu, mobile) |

`shared/` oʻyin qoidalari (server va brauzer uchun bitta), `server/` tarmoq, `client/` grafika va interfeys, `db/` baza sxemasi, `docs/` hujjatlar.
Boshlash: [docs/FAZA-0.md](docs/FAZA-0.md), [docs/JANG-VA-PVP.md](docs/JANG-VA-PVP.md), [docs/SINOV.md](docs/SINOV.md), [CREDITS.md](CREDITS.md).
