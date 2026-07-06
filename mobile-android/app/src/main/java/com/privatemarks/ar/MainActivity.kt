package com.privatemarks.ar

class MainActivity {
    fun createMarkerFlow() {
        // 1. Проверить разрешение камеры и геолокации.
        // 2. Запустить ARCore session.
        // 3. Дать пользователю поставить визуальную метку.
        // 4. Host Cloud Anchor.
        // 5. Отправить Cloud Anchor ID и координаты на backend.
        // 6. Показать пользователю shareCode.
    }

    fun resolveMarkerFlow(shareCode: String) {
        // 1. Получить marker по коду с backend.
        // 2. Провести пользователя к примерной геопозиции.
        // 3. Запустить ARCore session.
        // 4. Resolve Cloud Anchor ID.
        // 5. Показать 3D-маркер в камере.
    }
}
