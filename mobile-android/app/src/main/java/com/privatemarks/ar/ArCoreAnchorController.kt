package com.privatemarks.ar

class ArCoreAnchorController {
    fun hostAnchorAtCurrentPose(): String {
        // Здесь должен быть вызов ARCore Cloud Anchor host flow.
        // Результат: Cloud Anchor ID, который сохраняется на backend.
        // В production нужно обрабатывать состояния: TASK_IN_PROGRESS, SUCCESS, ERROR.
        throw NotImplementedError("ARCore Cloud Anchor host flow must be implemented with ARCore SDK")
    }

    fun resolveAnchor(cloudAnchorId: String) {
        // Здесь должен быть вызов ARCore Cloud Anchor resolve flow.
        // После успешного resolve приложение размещает 3D-маркер в позиции восстановленного anchor.
        throw NotImplementedError("ARCore Cloud Anchor resolve flow must be implemented with ARCore SDK")
    }
}
