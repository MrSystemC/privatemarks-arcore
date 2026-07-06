# PrivateMarks Backend

## Требования

- Node.js 20+
- Docker
- npm

## Локальный запуск

```bash
cd backend
cp .env.example .env
docker compose up -d
npm install
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run dev
```

Проверка:

```bash
curl http://localhost:3000/health
```

## Демонстрационный backend-поток

Требуется `jq`.

```bash
./scripts/demo-flow.sh
```

Скрипт выполняет:

1. health-check;
2. dev-login;
3. создание тестовой метки;
4. получение метки по коду;
5. логирование просмотра;
6. список меток владельца.

## Важное

`LOCAL_TEST` позволяет проверить backend без настоящего ARCore Cloud Anchor ID. Для реального AR-режима Android-клиент должен передать `cloudAnchorId`, полученный после hosting Cloud Anchor.
