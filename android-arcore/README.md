# PrivateMarks ARCore Android Client

Нативный Android-клиент для настоящего ARCore Cloud Anchor.

## Быстрый старт

1. Открой `android-arcore` в Android Studio.
2. Включи `ARCore API` в Google Cloud.
3. Создай Android API key.
4. Вставь API key в `app/src/main/res/values/strings.xml`.
5. Проверь `server_base_url`.
6. Запусти на ARCore-supported Android устройстве.

## Backend

По умолчанию клиент подключается к:

```text
https://176.123.182.190.sslip.io
```

## Что делает клиент

- Host Cloud Anchor.
- Save Cloud Anchor ID to backend.
- Generate share code.
- Resolve Cloud Anchor by code.
- Draw marker at resolved AR pose.

## Важно

Это настоящий ARCore Cloud Anchor слой. Он не является PWA и не запускается из браузера.
