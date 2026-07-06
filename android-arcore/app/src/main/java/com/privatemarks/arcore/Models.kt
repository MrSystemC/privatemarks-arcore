package com.privatemarks.arcore

data class BackendMarker(
    val id: String,
    val title: String,
    val description: String?,
    val markerType: String,
    val shareCode: String,
    val cloudAnchorId: String
)

data class CreateMarkerResult(
    val shareCode: String,
    val markerId: String
)
