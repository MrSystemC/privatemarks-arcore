# API PrivateMarks AR

Base URL для локальной разработки:

http://localhost:3000

## POST /auth/dev-login

Создает dev-пользователя для локального MVP.

Request:

```json
{
  "email": "demo@example.com",
  "name": "Demo User"
}
```

Response:

```json
{
  "token": "dev-user-id",
  "user": {}
}
```

## POST /markers

Создает метку.

Headers:

Authorization: Bearer dev-user-id

Request:

```json
{
  "title": "Сервисная точка",
  "description": "Маркер возле люка",
  "anchorProvider": "ARCORE_CLOUD_ANCHOR",
  "cloudAnchorId": "ua-...",
  "latitude": 55.7558,
  "longitude": 37.6173,
  "altitude": 150.5,
  "markerType": "CHEST",
  "expiresAt": "2026-08-01T00:00:00.000Z"
}
```

Response:

```json
{
  "id": "...",
  "shareCode": "AB12CD",
  "marker": {}
}
```

## GET /markers/by-code/:shareCode

Возвращает метаданные метки по коду.

## DELETE /markers/:id

Удаляет метку владельцем.

## POST /markers/:id/resolve-log

Логирует попытку просмотра метки.

## GET /markers/me

Возвращает список активных меток текущего пользователя.

Headers:

Authorization: Bearer dev-user-id

## GET /markers/:id

Возвращает конкретную метку владельца.

Headers:

Authorization: Bearer dev-user-id

## PATCH /markers/:id

Обновляет название, описание, тип метки или срок жизни.

Headers:

Authorization: Bearer dev-user-id

Request:

```json
{
  "title": "Новое название",
  "description": "Новое описание",
  "markerType": "RED_DOT",
  "expiresAt": null
}
```
