package com.privatemarks.arcore

import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

class BackendApi(private val baseUrl: String) {
    private var token: String = ""

    fun login(email: String = "android@privatemarks.local", name: String = "ARCore User"): String {
        val body = JSONObject()
            .put("email", email)
            .put("name", name)
            .toString()

        val json = request("POST", "/auth/dev-login", body, auth = false)
        token = json.getString("token")
        return token
    }

    fun createCloudAnchorMarker(
        title: String,
        description: String,
        markerType: String,
        cloudAnchorId: String
    ): CreateMarkerResult {
        ensureToken()

        val body = JSONObject()
            .put("title", title)
            .put("description", description)
            .put("anchorProvider", "ARCORE_CLOUD")
            .put("cloudAnchorId", cloudAnchorId)
            .put("markerType", markerType)
            .toString()

        val json = request("POST", "/markers", body, auth = true)
        return CreateMarkerResult(
            shareCode = json.getString("shareCode"),
            markerId = json.getJSONObject("marker").getString("id")
        )
    }

    fun resolveMarkerByCode(code: String): BackendMarker {
        val json = request("GET", "/markers/by-code/${code.trim().uppercase()}", null, auth = false)
        val marker = json.getJSONObject("marker")

        return BackendMarker(
            id = marker.getString("id"),
            title = marker.optString("title", "AR-метка"),
            description = marker.optString("description", ""),
            markerType = marker.optString("markerType", "RED_DOT"),
            shareCode = marker.optString("shareCode", code.trim().uppercase()),
            cloudAnchorId = marker.getString("cloudAnchorId")
        )
    }

    fun logResolved(markerId: String) {
        val body = JSONObject()
            .put("success", true)
            .toString()

        request("POST", "/markers/$markerId/resolve-log", body, auth = false)
    }

    private fun ensureToken() {
        if (token.isBlank()) login()
    }

    private fun request(method: String, path: String, body: String?, auth: Boolean): JSONObject {
        val url = URL(baseUrl.trimEnd('/') + path)
        val conn = (url.openConnection() as HttpURLConnection)
        conn.requestMethod = method
        conn.connectTimeout = 15000
        conn.readTimeout = 30000
        conn.setRequestProperty("Content-Type", "application/json")
        if (auth && token.isNotBlank()) conn.setRequestProperty("Authorization", "Bearer $token")

        if (body != null) {
            conn.doOutput = true
            conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
        }

        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = BufferedReader(InputStreamReader(stream)).use { it.readText() }

        if (code !in 200..299) {
            throw IllegalStateException("Backend HTTP $code: $text")
        }

        return if (text.isBlank()) JSONObject() else JSONObject(text)
    }
}
