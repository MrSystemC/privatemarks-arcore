package com.privatemarks.ar

class ArMarkerRepository(
    private val baseUrl: String,
    private val bearerToken: String
) {
    suspend fun createMarker(request: CreateMarkerRequest): CreateMarkerResponse {
        // MVP точка интеграции HTTP-клиента.
        // Рекомендуется Ktor Client или Retrofit.
        // POST $baseUrl/markers Authorization: Bearer $bearerToken
        throw NotImplementedError("HTTP client integration is not implemented in the starter skeleton")
    }

    suspend fun getMarkerByCode(code: String): MarkerDto {
        // GET $baseUrl/markers/by-code/$code
        throw NotImplementedError("HTTP client integration is not implemented in the starter skeleton")
    }
}
