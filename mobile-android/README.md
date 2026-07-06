# Android MVP каркас

Эта папка содержит каркас Android-логики. Для полноценной сборки нужно создать Android Studio проект и перенести классы в пакет com.privatemarks.ar.

## Требования

- Android Studio.
- ARCore совместимое устройство.
- Google Play Services for AR.
- Google Cloud проект с включенным ARCore API.
- Разрешения CAMERA, INTERNET, ACCESS_FINE_LOCATION.

## Главные классы

- MainActivity.kt: точка входа.
- ArMarkerRepository.kt: обмен с backend.
- MarkerModels.kt: модели данных.
- ArCoreAnchorController.kt: место интеграции Cloud Anchor host/resolve.

## Что добавить на следующем шаге

- Gradle зависимости ARCore.
- SceneView или собственный OpenGL renderer.
- UI создания и поиска меток.
