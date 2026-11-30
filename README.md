# Практична робота №11 — автоматизоване тестування та документування API

**№23 у журналі · варіант №3 «Одяг та взуття».** Проєкт продовжує [lab9WEB](https://github.com/Konxma/lab9WEB) та використовує його каталог, PostgreSQL, міграції, JWT і ролі ADMIN, STYLIST, BUYER.

| Робота | Код |
| --- | --- |
| Т11 · Тестування та документування API | [Каталог](src/clothes), [тести Jest і Supertest](test), [Swagger](src/swagger.ts) |

## Запуск

Потрібні Node.js 22+, npm, PostgreSQL. Перший запуск у PowerShell або Bash:

```sh
npm ci
npm run setup
docker compose up -d --wait
npm run build
npm run migration:run
npm start
```

`npm run setup` створює локальний `.env` із різними JWT-секретами. Якщо продовжуєте на базі Т9, задайте її реквізити в `.env`. Налаштування облікових записів, ролей, міграцій і seed описані також у [README Т9](https://github.com/Konxma/lab9WEB#readme).

| Адреса | Призначення |
| --- | --- |
| [Swagger UI](http://localhost:3000/api/docs) | Тестування REST і JWT |
| [OpenAPI JSON](http://localhost:3000/api/docs-json) | Машинозчитувана специфікація |

## Т11 · Swagger і тести

1. У Swagger виконайте `POST /auth/login` і вставте `accessToken` у **Authorize** без префікса Bearer.
2. Виконайте `POST /clothes` зі справжнім UUID колекції. Розмір `M` повертає 201, `XXXL` повертає 400. Запит без JWT повертає 401, а покупець отримує 403.
3. Відкрийте `GET /clothes/{id}`, щоб перевірити збережений товар разом із матеріалами, колекцією й доглядом.

```powershell
npm run test:unit
$env:TEST_DB_NAME = 'web10_test'
npm run test:e2e
npm run test:cov
npm run test:lab9
```

Заздалегідь створіть порожню PostgreSQL-базу `web10_test`. У Bash використайте `export TEST_DB_NAME=web10_test`. Тест Т9 скидає міграції в спеціальній тестовій базі. E2E Т11 перевіряє PostgreSQL з міграціями й реальні HTTP-маршрути через Supertest. HTML-звіт тестового покриття розташований у `coverage/lcov-report/index.html`. Звіт вимірює лише сервіс і контролер каталогу.

Для контейнерної збірки передбачено `Dockerfile`. Міграції слід застосувати до PostgreSQL перед стартом сервера. Виробничий режим Т9 вимагає HTTPS для захищеної refresh-cookie.

[Контрольні питання](docs/defense.md)

## Скриншоти перевірки

![t11-swagger.png](docs/screenshots/t11-swagger.png)

![t11-coverage.png](docs/screenshots/t11-coverage.png)

