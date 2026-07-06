# Phase 10: финальный ARCore Cloud Anchor

## Что добавлено

Добавлен нативный Android-клиент `android-arcore`, который использует настоящий ARCore Cloud Anchor:

- создает локальный AR-якорь по hit-test;
- включает `Config.CloudAnchorMode.ENABLED`;
- вызывает `hostCloudAnchorAsync()`;
- получает настоящий `cloudAnchorId`;
- сохраняет `cloudAnchorId` в уже работающий backend;
- получает `shareCode`;
- по коду берет `cloudAnchorId` с backend;
- вызывает `resolveCloudAnchorAsync()`;
- отображает найденную метку поверх ARCore-камеры;
- пишет `resolve-log` в backend.

## Почему это отдельный Android-клиент

Web/PWA-версия остается рабочим публичным интерфейсом, но настоящий ARCore Cloud Anchor работает через ARCore SDK на Android/iOS/Unity. Браузерная web-overlay версия не может полноценно заменить Cloud Anchor.

## Что нужно сделать в Google Cloud

1. Открыть Google Cloud Console.
2. Создать или выбрать проект.
3. Включить `ARCore API`.
4. Создать API key.
5. Ограничить API key по Android app:
   - package name: `com.privatemarks.arcore`;
   - SHA-1 сертификата debug/release.
6. Вставить ключ в файл:

```text
android-arcore/app/src/main/res/values/strings.xml
```

в строку:

```xml
<string name="arcore_api_key">PASTE_ARCORE_API_KEY_HERE</string>
```

Для API key срок жизни Cloud Anchor ограничен 24 часами. Для TTL больше 1 дня нужна keyless authorization.

## Backend

Backend уже запущен на:

```text
https://176.123.182.190.sslip.io
```

Android-клиент берет этот адрес из:

```text
android-arcore/app/src/main/res/values/strings.xml
```

```xml
<string name="server_base_url">https://176.123.182.190.sslip.io</string>
```

## Сборка Android

Открыть папку `android-arcore` в Android Studio.

Потом:

1. Sync Gradle.
2. Подключить Android-телефон с поддержкой ARCore.
3. Установить Google Play Services for AR.
4. Run app.

## Сценарий проверки

### Создатель

1. Открывает Android app.
2. Наводит камеру на место.
3. Медленно обходит точку, чтобы ARCore собрал feature map.
4. Нажимает `Создать ARCore-якорь`.
5. Ждет код.
6. Передает код второму пользователю.

### Получатель

1. Открывает Android app.
2. Вводит код.
3. Нажимает `Найти по коду`.
4. Наводит камеру на то же место.
5. После resolve видит метку в той же физической точке.

## Важные ограничения

- Нужен ARCore-supported Android device.
- Нужен интернет.
- Нужен включенный ARCore API в Google Cloud.
- Нужен API key или keyless authorization.
- При API key Cloud Anchor живет максимум 24 часа.
- Визуально пустые, темные, зеркальные и однотонные поверхности ухудшают resolve.
- Для устойчивого результата нужно двигаться вокруг точки, а не просто крутиться на месте.
