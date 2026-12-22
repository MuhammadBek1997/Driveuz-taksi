package uz.gooddrive.driver

import androidx.compose.ui.graphics.Color

data class Paint(
    val canvas: Color,
    val card: Color,
    val ink: Color,
    val muted: Color,
    val line: Color,
    val soft: Color,
    val dark: Boolean,
)

val Teal = Color(0xFF13A59C)
val TealDeep = Color(0xFF0E8A83)
val Danger = Color(0xFFE5484D)

fun paint(dark: Boolean) = if (dark) {
    Paint(
        canvas = Color(0xFF1F2937),
        card = Color(0xFF374151),
        ink = Color(0xFFF9FAFB),
        muted = Color(0xFFD1D5DB),
        line = Color(0xFF4B5563),
        soft = Color(0xFF1A3F3C),
        dark = true,
    )
} else {
    Paint(
        canvas = Color(0xFFF2F2F7),
        card = Color.White,
        ink = Color(0xFF0F172A),
        muted = Color(0xFF667085),
        line = Color(0xFFEAECF0),
        soft = Color(0xFFD7EFEA),
        dark = false,
    )
}
