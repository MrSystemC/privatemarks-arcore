package com.privatemarks.ar

data class CreateMarkerRequest(
    val title: String,
    val description: String?,
    val anchorProvider: String,
    val cloudAnchorId: String?,
    val latitude: Double?,
    val longitude: Double?,
    val altitude: Double?,
    val markerType: String,
    val expiresAt: String?
)

data class MarkerDto(
    val id: String,
    val title: String,
    val description: String?,
    val anchorProvider: String,
    val cloudAnchorId: String?,
    val latitude: Double?,
    val longitude: Double?,
    val altitude: Double?,
    val markerType: String,
    val shareCode: String
)

data class CreateMarkerResponse(
    val id: String,
    val shareCode: String,
    val marker: MarkerDto
)
