# Phase 8: Web App PWA

Цель: закрепить проект как web-приложение.

## Запуск в Termux

```bash
pg_ctl -D $PREFIX/var/lib/postgresql -l $PREFIX/var/lib/postgresql/logfile start
cd ~/arpm_phase8_webapp_pwa/backend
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

## Для реального запуска

Для камеры и GPS на другом устройстве нужен HTTPS. Локальный `127.0.0.1` работает на этом же телефоне, но для передачи ссылки другому устройству потребуется:

- VPS или хостинг;
- домен;
- HTTPS-сертификат;
- PostgreSQL на сервере;
- переменная `DATABASE_URL`;
- запуск backend через PM2 или systemd;
- reverse proxy через Nginx или Caddy.

## Что есть

- Создание метки.
- Сохранение координат.
- Сохранение экранной позиции `screenX/screenY`.
- Получение кода.
- Viewer-ссылка.
- Камера через браузер.
- Overlay-метка поверх камеры.
- Логирование успешного поиска.

## Что дальше

Phase 9: подготовка к публичному онлайн-деплою.
