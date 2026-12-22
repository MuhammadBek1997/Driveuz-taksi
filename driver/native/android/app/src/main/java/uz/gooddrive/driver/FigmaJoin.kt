package uz.gooddrive.driver

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Badge
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.DirectionsCar
import androidx.compose.material.icons.outlined.HelpOutline
import androidx.compose.material.icons.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.SwapHoriz
import androidx.compose.material.icons.outlined.AirlineSeatReclineNormal
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Mint = Color(0xFFE7F7F5)
private val Ok = Color(0xFF22A447)
private val Wait = Color(0xFFF5A300)
private val Photo = Color(0xFF4B5563)
private val Track = Color(0xFFE4E7EC)

private val shotKeys = listOf("front", "rear", "leftSide", "rightSide", "cabin", "seat", "trunk")

@Composable
fun FigmaJoin(app: DriverApp) {
    val p = paint(app.dark)
    var help by remember { mutableStateOf(false) }
    val shotsLeft = app.photos.count { !it }
    val selfieLeft = if (app.selfieDone) 0 else 1
    val left = shotsLeft + selfieLeft
    val doneShots = app.photos.count { it }
    if (help) {
        AlertDialog(
            onDismissRequest = { help = false },
            confirmButton = { TextButton(onClick = { help = false }) { Text(app.t("continue"), color = Teal) } },
            title = { Text(app.t("docs")) },
            text = { Text(app.t("docsHint")) },
        )
    }
    Column(Modifier.fillMaxSize().background(p.canvas).statusBarsPadding().navigationBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            CircleBtn(p.card, { if (app.stack.size > 1) app.back() }) {
                Text("‹", color = p.ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            }
            Text(app.t("joinTitle"), modifier = Modifier.weight(1f), color = p.ink, fontWeight = FontWeight.Bold, fontSize = 16.sp, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            CircleBtn(p.card, { help = true }) {
                Icon(Icons.Outlined.HelpOutline, null, tint = p.muted, modifier = Modifier.size(18.dp))
            }
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp)) {
            Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                repeat(4) { index ->
                    Box(Modifier.weight(1f).height(4.dp).clip(RoundedCornerShape(2.dp)).background(if (index < 2) Teal else Track))
                }
            }
            Text(app.t("step"), color = Teal, fontSize = 13.sp, modifier = Modifier.padding(top = 10.dp))
            Text(app.t("servicesQ"), color = p.ink, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.padding(top = 4.dp, bottom = 12.dp))
            ServiceRow(app, Icons.Outlined.DirectionsCar, "taxi", app.taxi) { app.taxi = !app.taxi }
            ServiceRow(app, Icons.Outlined.AirlineSeatReclineNormal, "peregon", app.peregon) { app.peregon = !app.peregon }
            ServiceRow(app, Icons.Outlined.SwapHoriz, "intercity", app.intercity) { app.intercity = !app.intercity }
            Text(app.t("docs"), color = p.muted, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp, bottom = 8.dp))
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(p.card)) {
                DocRow(app, Icons.Outlined.Badge, app.t("license"), true, false)
                DocRow(app, Icons.Outlined.Description, app.t("passport"), true, true)
                DocRow(app, Icons.Outlined.Person, app.t("selfie"), app.selfieDone, true) { app.selfieDone = !app.selfieDone }
            }
            Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(app.t("carPhotos"), color = p.muted, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                Text("$doneShots / 7", color = Teal, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text("  ${app.t("seeAll")}", color = Teal, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Icon(Icons.Outlined.KeyboardArrowRight, null, tint = Teal, modifier = Modifier.size(16.dp))
            }
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                shotKeys.forEachIndexed { index, key ->
                    Shot(app, app.t(key), app.photos[index]) { app.photos[index] = true }
                }
            }
            Box(Modifier.height(16.dp))
        }
        val enabled = left == 0
        Box(
            Modifier
                .padding(horizontal = 20.dp, vertical = 12.dp)
                .fillMaxWidth()
                .height(54.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(if (enabled) Teal else Color(0xFFB7E6E2))
                .clickable(enabled = enabled) { app.go(Screen.Review) },
            contentAlignment = Alignment.Center,
        ) {
            Text(if (enabled) app.t("continue") else uploadsLeft(app.lang, left), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
        }
    }
}

@Composable
private fun CircleBtn(fill: Color, onClick: () -> Unit, content: @Composable () -> Unit) {
    Box(
        Modifier.size(36.dp).clip(CircleShape).background(fill).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
        content = { content() },
    )
}

@Composable
private fun ServiceRow(app: DriverApp, icon: ImageVector, key: String, on: Boolean, toggle: () -> Unit) {
    val p = paint(app.dark)
    Row(
        Modifier
            .padding(bottom = 10.dp)
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(if (on) Mint else p.card)
            .border(1.dp, if (on) Teal else p.line, RoundedCornerShape(16.dp))
            .clickable(onClick = toggle)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(if (on) Teal else Color(0xFFF2F4F7)), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = if (on) Color.White else Color(0xFF98A2B3), modifier = Modifier.size(20.dp))
        }
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
            Text(app.t(key), color = p.ink, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Text(app.t("${key}Sub"), color = p.muted, fontSize = 12.sp)
        }
        Box(
            Modifier.size(22.dp).clip(CircleShape).background(if (on) Teal else Color.Transparent).border(1.5.dp, if (on) Teal else Color(0xFFD0D5DD), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            if (on) Icon(Icons.Outlined.Check, null, tint = Color.White, modifier = Modifier.size(14.dp))
        }
    }
}

@Composable
private fun DocRow(app: DriverApp, icon: ImageVector, title: String, done: Boolean, line: Boolean, onClick: (() -> Unit)? = null) {
    val p = paint(app.dark)
    Column(Modifier.then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)) {
        if (line) Box(Modifier.padding(start = 52.dp).fillMaxWidth().height(1.dp).background(p.line))
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(26.dp).clip(RoundedCornerShape(8.dp)).background(if (done) Ok else Wait), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = Color.White, modifier = Modifier.size(15.dp))
            }
            Text(title, modifier = Modifier.weight(1f).padding(horizontal = 12.dp), color = p.ink, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text(if (done) app.t("uploaded") else app.t("pending"), color = if (done) Ok else Wait, fontWeight = FontWeight.Bold, fontSize = 13.sp)
        }
    }
}

@Composable
private fun Shot(app: DriverApp, label: String, done: Boolean, onClick: () -> Unit) {
    val p = paint(app.dark)
    Column(Modifier.width(72.dp).clickable(enabled = !done, onClick = onClick), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(72.dp, 60.dp), contentAlignment = Alignment.Center) {
            if (done) {
                Box(Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)).background(Photo), contentAlignment = Alignment.Center) {
                    Icon(Icons.Outlined.DirectionsCar, null, tint = Color.White, modifier = Modifier.size(26.dp))
                }
                Box(
                    Modifier.align(Alignment.TopEnd).padding(4.dp).size(16.dp).clip(CircleShape).background(Ok),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.Outlined.Check, null, tint = Color.White, modifier = Modifier.size(10.dp)) }
            } else {
                Box(
                    Modifier.fillMaxSize().drawBehind {
                        drawRoundRect(
                            color = Color(0xFF98A2B3),
                            cornerRadius = CornerRadius(24f, 24f),
                            style = Stroke(width = 3f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(12f, 10f))),
                        )
                    },
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.Outlined.PhotoCamera, null, tint = Color(0xFF98A2B3), modifier = Modifier.size(22.dp)) }
            }
        }
        Text(label, color = p.muted, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp), maxLines = 1)
    }
}
