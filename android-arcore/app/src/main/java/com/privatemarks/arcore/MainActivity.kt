package com.privatemarks.arcore

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.os.Bundle
import android.view.*
import android.widget.*
import com.google.ar.core.*
import java.util.concurrent.atomic.AtomicBoolean
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10

class MainActivity : Activity(), GLSurfaceView.Renderer {
    private lateinit var surfaceView: GLSurfaceView
    private lateinit var overlay: ArOverlayView
    private lateinit var status: TextView
    private lateinit var codeInput: EditText
    private lateinit var hostButton: Button
    private lateinit var resolveButton: Button

    private val backgroundRenderer = BackgroundRenderer()
    private var session: Session? = null
    private var installRequested = false
    private var viewportWidth = 1
    private var viewportHeight = 1
    private var lastTap: MotionEvent? = null

    private var activeAnchor: Anchor? = null
    private var activeMarker: BackendMarker? = null
    private var activeShareCode: String = ""
    private var hosting = AtomicBoolean(false)
    private var resolving = AtomicBoolean(false)

    private lateinit var api: BackendApi

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        api = BackendApi(getString(resources.getIdentifier("server_base_url", "string", packageName)))

        val root = FrameLayout(this)

        surfaceView = GLSurfaceView(this).apply {
            preserveEGLContextOnPause = true
            setEGLContextClientVersion(2)
            setRenderer(this@MainActivity)
            renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
        }

        overlay = ArOverlayView(this)

        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 24, 24, 24)
            setBackgroundColor(0x99030712.toInt())
        }

        status = TextView(this).apply {
            text = "Готово. Наведи камеру, двигайся вокруг точки, затем нажми «Создать ARCore-якорь»."
            setTextColor(0xffffffff.toInt())
            textSize = 15f
        }

        codeInput = EditText(this).apply {
            hint = "Код метки"
            setTextColor(0xffffffff.toInt())
            setHintTextColor(0xffaebbd0.toInt())
            setSingleLine(true)
        }

        hostButton = Button(this).apply { text = "Создать ARCore-якорь" }
        resolveButton = Button(this).apply { text = "Найти по коду" }

        panel.addView(status)
        panel.addView(hostButton)
        panel.addView(codeInput)
        panel.addView(resolveButton)

        val panelParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM
        )

        root.addView(surfaceView)
        root.addView(overlay)
        root.addView(panel, panelParams)

        setContentView(root)

        surfaceView.setOnTouchListener { _, event ->
            if (event.action == MotionEvent.ACTION_UP) {
                lastTap = MotionEvent.obtain(event)
            }
            true
        }

        hostButton.setOnClickListener {
            status("Коснись нужной точки на плоскости в AR. Если уже коснулся — жду hit-test.")
            hosting.set(false)
            lastTap = MotionEvent.obtain(System.currentTimeMillis(), System.currentTimeMillis(), MotionEvent.ACTION_UP, viewportWidth / 2f, viewportHeight / 2f, 0)
        }

        resolveButton.setOnClickListener {
            val code = codeInput.text.toString().trim()
            if (code.isBlank()) {
                status("Введи код метки.")
            } else {
                resolveByCode(code)
            }
        }

        requestCameraIfNeeded()
    }

    override fun onResume() {
        super.onResume()
        if (!hasCameraPermission()) {
            requestCameraIfNeeded()
            return
        }

        try {
            if (session == null) {
                when (ArCoreApk.getInstance().requestInstall(this, !installRequested)) {
                    ArCoreApk.InstallStatus.INSTALL_REQUESTED -> {
                        installRequested = true
                        return
                    }
                    ArCoreApk.InstallStatus.INSTALLED -> {}
                }

                session = Session(this)
                val config = Config(session)
                config.cloudAnchorMode = Config.CloudAnchorMode.ENABLED
                config.planeFindingMode = Config.PlaneFindingMode.HORIZONTAL_AND_VERTICAL
                config.updateMode = Config.UpdateMode.LATEST_CAMERA_IMAGE
                session!!.configure(config)
            }
            session?.resume()
            surfaceView.onResume()
        } catch (e: Exception) {
            status("Ошибка ARCore: ${e.message}")
        }
    }

    override fun onPause() {
        super.onPause()
        surfaceView.onPause()
        session?.pause()
    }

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glClearColor(0f, 0f, 0f, 1f)
        backgroundRenderer.createOnGlThread()
        session?.setCameraTextureName(backgroundRenderer.textureId)
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        viewportWidth = width
        viewportHeight = height
        GLES20.glViewport(0, 0, width, height)
        session?.setDisplayGeometry(windowManager.defaultDisplay.rotation, width, height)
    }

    override fun onDrawFrame(gl: GL10?) {
        val s = session ?: return

        try {
            s.setCameraTextureName(backgroundRenderer.textureId)
            val frame = s.update()
            backgroundRenderer.draw(frame)

            if (frame.camera.trackingState != TrackingState.TRACKING) {
                runOnUiThread { overlay.hideMarker() }
                return
            }

            processTapIfAny(frame)
            updateAnchorProjection(frame)
        } catch (e: Throwable) {
            runOnUiThread { status("AR frame error: ${e.message}") }
        }
    }

    private fun processTapIfAny(frame: Frame) {
        val tap = lastTap ?: return
        lastTap = null

        if (hosting.get()) return

        val hits = frame.hitTest(tap)
        val hit = hits.firstOrNull { hitResult ->
            val trackable = hitResult.trackable
            (trackable is Plane && trackable.isPoseInPolygon(hitResult.hitPose)) ||
                (trackable is Point && trackable.orientationMode == Point.OrientationMode.ESTIMATED_SURFACE_NORMAL)
        } ?: run {
            runOnUiThread { status("Плоскость не найдена. Медленно поводь камерой по месту и попробуй снова.") }
            return
        }

        val quality = session?.estimateFeatureMapQualityForHosting(frame.camera.pose)
        if (quality == Session.FeatureMapQuality.INSUFFICIENT) {
            runOnUiThread { status("Мало визуальных признаков. Обойди точку с разных сторон и попробуй еще раз.") }
            return
        }

        val localAnchor = hit.createAnchor()
        activeAnchor?.detach()
        activeAnchor = localAnchor
        activeShareCode = ""

        hosting.set(true)
        runOnUiThread { status("Хостинг Cloud Anchor... Держи камеру на месте.") }

        session?.hostCloudAnchorAsync(localAnchor, 1) { cloudAnchorId, state ->
            hosting.set(false)
            if (state == Anchor.CloudAnchorState.SUCCESS && !cloudAnchorId.isNullOrBlank()) {
                saveHostedAnchor(cloudAnchorId)
            } else {
                runOnUiThread { status("Ошибка hosting: $state") }
            }
        }
    }

    private fun saveHostedAnchor(cloudAnchorId: String) {
        Thread {
            try {
                val result = api.createCloudAnchorMarker(
                    title = "ARCore-метка",
                    description = "Настоящий ARCore Cloud Anchor",
                    markerType = "RED_DOT",
                    cloudAnchorId = cloudAnchorId
                )
                activeShareCode = result.shareCode
                runOnUiThread {
                    codeInput.setText(result.shareCode)
                    status("Готово. Cloud Anchor сохранен. Код: ${result.shareCode}")
                }
            } catch (e: Exception) {
                runOnUiThread { status("Cloud Anchor создан, но backend не сохранил код: ${e.message}") }
            }
        }.start()
    }

    private fun resolveByCode(code: String) {
        if (resolving.get()) return

        Thread {
            try {
                val marker = api.resolveMarkerByCode(code)
                activeMarker = marker
                activeShareCode = marker.shareCode

                runOnUiThread { status("Cloud Anchor ID получен. Идет resolve в ARCore...") }

                resolving.set(true)
                session?.resolveCloudAnchorAsync(marker.cloudAnchorId) { anchor, state ->
                    resolving.set(false)
                    if (state == Anchor.CloudAnchorState.SUCCESS && anchor != null) {
                        activeAnchor?.detach()
                        activeAnchor = anchor
                        Thread { runCatching { api.logResolved(marker.id) } }.start()
                        runOnUiThread { status("Метка найдена в ARCore. Код: ${marker.shareCode}") }
                    } else {
                        runOnUiThread { status("Ошибка resolve: $state") }
                    }
                } ?: runOnUiThread { status("ARCore Session еще не готова.") }
            } catch (e: Exception) {
                resolving.set(false)
                runOnUiThread { status("Ошибка поиска: ${e.message}") }
            }
        }.start()
    }

    private fun updateAnchorProjection(frame: Frame) {
        val anchor = activeAnchor ?: return
        if (anchor.trackingState != TrackingState.TRACKING) return

        val view = FloatArray(16)
        val projection = FloatArray(16)
        val model = FloatArray(16)
        val modelView = FloatArray(16)
        val mvp = FloatArray(16)
        val point = floatArrayOf(0f, 0f, 0f, 1f)
        val clip = FloatArray(4)

        frame.camera.getViewMatrix(view, 0)
        frame.camera.getProjectionMatrix(projection, 0, 0.1f, 100f)
        anchor.pose.toMatrix(model, 0)

        Matrix.multiplyMM(modelView, 0, view, 0, model, 0)
        Matrix.multiplyMM(mvp, 0, projection, 0, modelView, 0)
        Matrix.multiplyMV(clip, 0, mvp, 0, point, 0)

        if (clip[3] <= 0f) return
        val ndcX = clip[0] / clip[3]
        val ndcY = clip[1] / clip[3]
        val x = ((ndcX + 1f) * 0.5f * viewportWidth)
        val y = ((1f - ndcY) * 0.5f * viewportHeight)

        val title = activeMarker?.title ?: "ARCore-метка"
        val code = activeShareCode

        runOnUiThread {
            overlay.showAt(x, y, title, code)
        }
    }

    private fun status(text: String) {
        runOnUiThread { status.text = text }
    }

    private fun hasCameraPermission(): Boolean {
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    }

    private fun requestCameraIfNeeded() {
        if (!hasCameraPermission()) {
            requestPermissions(arrayOf(Manifest.permission.CAMERA), 10)
        }
    }
}
