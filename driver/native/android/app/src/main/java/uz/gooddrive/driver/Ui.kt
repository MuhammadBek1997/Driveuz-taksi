package uz.gooddrive.driver

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun Shell(
    app: DriverApp,
    title: String,
    back: Boolean = false,
    right: @Composable (() -> Unit)? = null,
    footer: @Composable (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val p = paint(app.dark)
    Column(
        Modifier
            .fillMaxSize()
            .background(p.canvas)
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (back) {
                Text(
                    "‹",
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .clickable { app.back() }
                        .padding(horizontal = 12.dp, vertical = 4.dp),
                    color = p.ink,
                    fontSize = 28.sp,
                    fontWeight = FontWeight.Bold,
                )
            } else {
                Box(Modifier.padding(horizontal = 12.dp))
            }
            Text(title, modifier = Modifier.weight(1f), color = p.ink, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, textAlign = TextAlign.Center)
            Box(Modifier.padding(end = 8.dp)) { right?.invoke() }
        }
        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            content = content,
        )
        if (footer != null) {
            Column(Modifier.padding(horizontal = 20.dp).padding(bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                footer()
            }
        }
    }
}

@Composable
fun Primary(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth().height(54.dp),
        shape = RoundedCornerShape(14.dp),
        colors = ButtonDefaults.buttonColors(containerColor = Teal, contentColor = Color.White, disabledContainerColor = Teal.copy(alpha = 0.4f), disabledContentColor = Color.White),
    ) { Text(label, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
}

@Composable
fun Secondary(label: String, danger: Boolean = false, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth().height(54.dp),
        shape = RoundedCornerShape(14.dp),
        colors = ButtonDefaults.buttonColors(containerColor = if (danger) Danger else Color(0xFFE7F7F5), contentColor = if (danger) Color.White else TealDeep),
    ) { Text(label, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
}

@Composable
fun CardBox(app: DriverApp, selected: Boolean = false, onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    val p = paint(app.dark)
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(if (selected) p.soft else p.card)
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier)
            .padding(14.dp),
        content = content,
    )
}

@Composable
fun Muted(app: DriverApp, text: String) {
    Text(text, color = paint(app.dark).muted, fontSize = 13.sp)
}

@Composable
fun Ink(app: DriverApp, text: String, size: Int = 16, weight: FontWeight = FontWeight.Bold) {
    Text(text, color = paint(app.dark).ink, fontSize = size.sp, fontWeight = weight)
}

@Composable
fun FieldBox(app: DriverApp, label: String, value: String, number: Boolean = false, onChange: (String) -> Unit) {
    val p = paint(app.dark)
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(label) },
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = Teal,
            unfocusedBorderColor = p.line,
            focusedTextColor = p.ink,
            unfocusedTextColor = p.ink,
            focusedLabelColor = Teal,
            unfocusedLabelColor = p.muted,
            cursorColor = Teal,
        ),
        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(
            keyboardType = if (number) androidx.compose.ui.text.input.KeyboardType.Number else androidx.compose.ui.text.input.KeyboardType.Text,
        ),
    )
}

@Composable
fun LangRow(app: DriverApp) {
    val p = paint(app.dark)
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Lang.entries.forEach { lang ->
            val on = app.lang == lang
            Text(
                lang.name,
                modifier = Modifier
                    .clip(RoundedCornerShape(20.dp))
                    .background(if (on) Teal else p.card)
                    .clickable { app.lang = lang }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                color = if (on) Color.White else p.ink,
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp,
            )
        }
    }
}

@Composable
fun Stat(app: DriverApp, label: String, value: String) {
    CardBox(app) {
        Muted(app, label)
        Ink(app, value, 18)
    }
}

@Composable
fun RowScope.StatCell(app: DriverApp, label: String, value: String) {
    Box(Modifier.weight(1f)) { Stat(app, label, value) }
}

@Composable
fun RoadMap() {
    Canvas(
        Modifier
            .fillMaxWidth()
            .height(180.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFFD7EFEA)),
    ) {
        drawLine(Color(0xFF94A3B8), Offset(0f, size.height * 0.7f), Offset(size.width, size.height * 0.25f), strokeWidth = 22f)
        drawLine(Color.White, Offset(0f, size.height * 0.7f), Offset(size.width, size.height * 0.25f), strokeWidth = 3f)
        drawCircle(Teal, 18f, Offset(size.width * 0.72f, size.height * 0.38f))
        drawCircle(Color.White, 7f, Offset(size.width * 0.72f, size.height * 0.38f))
    }
}

@Composable
fun rememberDial(number: String): () -> Unit {
    val context = LocalContext.current
    return {
        context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$number")))
    }
}
