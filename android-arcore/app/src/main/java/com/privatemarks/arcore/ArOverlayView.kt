package com.privatemarks.arcore

import android.content.Context
import android.graphics.*
import android.view.View

class ArOverlayView(context: Context) : View(context) {
    private val markerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(239, 68, 68) }
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = 8f
    }
    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 38f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        textAlign = Paint.Align.CENTER
    }
    private val boxPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(205, 3, 7, 18) }

    private var visibleMarker = false
    private var x = 0f
    private var y = 0f
    private var title = "AR-метка"
    private var code = ""

    fun showAt(screenX: Float, screenY: Float, nextTitle: String, nextCode: String) {
        x = screenX
        y = screenY
        title = nextTitle
        code = nextCode
        visibleMarker = true
        postInvalidate()
    }

    fun hideMarker() {
        visibleMarker = false
        postInvalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (!visibleMarker) return

        val radius = 28f
        canvas.drawCircle(x, y, radius + 8f, ringPaint)
        canvas.drawCircle(x, y, radius, markerPaint)

        val text = if (code.isBlank()) title else "$title  ·  $code"
        val w = minOf(width - 32f, labelPaint.measureText(text) + 44f)
        val left = (x - w / 2).coerceIn(16f, width - w - 16f)
        val top = (y + 52f).coerceIn(24f, height - 92f)
        val rect = RectF(left, top, left + w, top + 70f)
        canvas.drawRoundRect(rect, 22f, 22f, boxPaint)
        canvas.drawText(text, rect.centerX(), rect.centerY() + 13f, labelPaint)
    }
}
