# PrivateMarks AR Phase 9.1 Fixed

Исправлена ошибка TypeScript в `backend/src/db.ts` и добавлены публичные маршруты для PWA-файлов.

# PrivateMarks AR — финальная инструкция публичного web-запуска

## 1. Что это

PrivateMarks AR — web-приложение для создания приватных визуальных меток в реальном пространстве.

Пользователь открывает сайт, разрешает камеру и GPS, создает метку, получает код или ссылку. Получатель открывает ссылку, включает камеру и видит метку поверх изображения.

## 2. Важная техническая граница

Текущая финальная web-версия — это production-ready web-overlay продукт. Она не является настоящим ARCore Cloud Anchor. Сантиметровая 3D-привязка к объектам требует отдельного WebXR/ARCore этапа.

## 3. Локальная проверка в Termux

```bash
cd ~
unzip ar_privatemarks_phase9_1_public_launch_fixed.zip
cd arpm_phase9_1_public_launch_fixed/backend
pkg install nodejs postgresql jq
pg_ctl -D $PREFIX/var/lib/postgresql -l $PREFIX/var/lib/postgresql/logfile start
createdb privatemarks
cat > .env <<EOF
DATABASE_URL=postgresql://$(whoami)@127.0.0.1:5432/privatemarks
PORT=3000
EOF
npm install --legacy-peer-deps --no-audit --no-fund
npm run dev
```

Открыть:

```text
http://127.0.0.1:3000
```

## 4. Публичный запуск на VPS

Минимальный сервер:

```text
Ubuntu 22.04/24.04
1 CPU
1-2 GB RAM
20 GB SSD
Docker
Docker Compose
Домен с A-записью на IP сервера
```

Установка на сервере:

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-plugin unzip
sudo systemctl enable --now docker
```

Загрузить архив на сервер:

```bash
scp ar_privatemarks_phase9_1_public_launch_fixed.zip root@SERVER_IP:/opt/
```

На сервере:

```bash
cd /opt
unzip ar_privatemarks_phase9_1_public_launch_fixed.zip
cd arpm_phase9_1_public_launch_fixed
cp .env.production.example .env
nano .env
```

В `.env` указать:

```env
DOMAIN=your-domain.com
PUBLIC_BASE_URL=https://your-domain.com
POSTGRES_PASSWORD=long_random_password_here
```

Запуск:

```bash
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

Проверка:

```bash
docker compose -f docker-compose.prod.yml ps
curl https://your-domain.com/health
```

## 5. Как пользоваться

Создатель:

1. Открывает `https://your-domain.com`.
2. Входит.
3. Нажимает `Открыть камеру`.
4. Нажимает `Режим размещения`.
5. Касается нужного места на изображении камеры.
6. Нажимает `Взять GPS телефона`.
7. Нажимает `Создать метку`.
8. Передает получателю viewer-ссылку.

Получатель:

1. Открывает ссылку `/viewer?code=КОД`.
2. Разрешает камеру и GPS.
3. Нажимает `Открыть камеру`.
4. Видит метку.
5. Нажимает `Метка найдена`.

## 6. Что обязательно перед рекламой

1. Подставить реальные реквизиты оператора в `privacy.html` и `terms.html`.
2. Проверить работу на Android Chrome и iOS Safari.
3. Проверить HTTPS.
4. Проверить создание и удаление меток.
5. Настроить резервное копирование PostgreSQL.
6. Не позиционировать сервис как безопасное место для передачи координат ключей, ценностей или опасных объектов.

## 7. Backup базы

```bash
docker exec privatemarks-db pg_dump -U privatemarks privatemarks > backup.sql
```

Восстановление:

```bash
cat backup.sql | docker exec -i privatemarks-db psql -U privatemarks -d privatemarks
```

## 8. Остановка

```bash
docker compose -f docker-compose.prod.yml down
```
