# PrivateMarks AR — Phase 10 ARCore Cloud Anchor

# PrivateMarks AR — Public Launch Build

Финальная web-версия продукта для публичного запуска.

## Состав

- Backend: Node.js, Fastify, TypeScript.
- Database: PostgreSQL через `pg`.
- Frontend: PWA web-приложение.
- Camera: browser `getUserMedia`.
- GPS: browser Geolocation API.
- Deploy: Docker Compose + Caddy HTTPS.

## Основной файл инструкции

Смотри `LAUNCH_INSTRUCTION.md`.

## Запуск локально

```bash
cd backend
npm install --legacy-peer-deps --no-audit --no-fund
cat > .env <<EOF
DATABASE_URL=postgresql://$(whoami)@127.0.0.1:5432/privatemarks
PORT=3000
EOF
npm run dev
```

## Публичный запуск

```bash
cp .env.production.example .env
nano .env
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

## Ограничение

Текущая версия является web-overlay AR MVP. Она готова как web-продукт, но не заменяет нативный ARCore/ARKit Cloud Anchor при требовании сантиметровой 3D-привязки.


См. `PHASE10_ARCORE_CLOUD_ANCHOR.md` и папку `android-arcore`.
