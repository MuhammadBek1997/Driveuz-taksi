package uz.driveuz.driver

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.IOException
import java.io.File
import kotlinx.coroutines.NonCancellable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.runtime.LaunchedEffect
import android.util.AtomicFile
import android.content.Context

/** Refresh token zaxira nusxaga tushmaydigan xususiy faylda saqlanadi. */
object Session {
    var tokens by mutableStateOf<Tokens?>(null)

    private fun file(context: Context) = AtomicFile(File(context.noBackupFilesDir, "refresh_token"))

    fun saved(context: Context): String? =
        runCatching { String(file(context).readFully()) }.getOrNull()?.takeIf { it.isNotBlank() }

    fun save(context: Context, value: Tokens) {
        val target = file(context)
        val stream = target.startWrite()
        try {
            stream.write(value.refreshToken.toByteArray())
            target.finishWrite(stream)
        } catch (e: IOException) {
            target.failWrite(stream)
            throw e
        }
    }

    fun clear(context: Context) = file(context).delete()
}

@Composable
fun LoginScreen(app: DriverApp) {
    val p = paint(app.dark)
    val scope = rememberCoroutineScope()
    var phone by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var challengeId by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val context = LocalContext.current.applicationContext
    var hasSaved by remember { mutableStateOf(Session.saved(context) != null) }

    fun send(block: suspend () -> Unit) {
        busy = true
        error = ""
        scope.launch {
            try {
                block()
            } catch (e: ApiException) {
                error = when (e.code) {
                    "UNAUTHENTICATED" -> "Kod noto‘g‘ri yoki eskirgan"
                    "RATE_LIMITED" -> "Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring"
                    "SMS_UNAVAILABLE" -> "SMS yuborilmadi. Birozdan keyin qayta urinib ko‘ring"
                    "FORBIDDEN" -> "Akkaunt bloklangan"
                    else -> "Xato ${e.status}: ${e.code}"
                }
            } catch (e: IOException) {
                error = "Internetga ulanib bo‘lmadi"
            } catch (e: Exception) {
                error = "Server javobida xato"
            } finally {
                busy = false
            }
        }
    }

    fun restore() = send {
        val saved = Session.saved(context) ?: return@send
        try {
            // NonCancellable: yangi token saqlanmay qolsa, server sessiyani yopadi.
            Session.tokens = withContext(NonCancellable + Dispatchers.IO) {
                Api.refresh(saved).also { Session.save(context, it) }
            }
        } catch (e: ApiException) {
            if (e.status != 401) throw e
            Session.clear(context)
            hasSaved = false
            error = "Sessiya tugadi, qaytadan kiring"
        }
    }

    LaunchedEffect(Unit) { if (hasSaved) restore() }

    Column(
        Modifier.fillMaxSize().background(p.canvas).safeDrawingPadding().imePadding().padding(24.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text("DriveUz haydovchi", color = p.ink, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)
        Text(
            if (hasSaved) "Hisobingizga kirilmoqda" else if (challengeId == null) "Telefon raqamingizni kiriting" else "SMS orqali kelgan 6 xonali kodni kiriting",
            color = p.muted,
            modifier = Modifier.padding(top = 8.dp, bottom = 16.dp),
        )

        if (hasSaved) {
            if (error.isNotEmpty()) Text(error, color = Color(0xFFD92D20))
            TextButton(onClick = { restore() }, enabled = !busy) {
                Text(if (busy) "Kuting..." else "Qayta urinish", color = Teal)
            }
            return@Column
        }

        if (challengeId == null) {
            OutlinedTextField(
                value = phone,
                onValueChange = { phone = it.filter(Char::isDigit).take(9) },
                prefix = { Text("+998 ") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                modifier = Modifier.fillMaxWidth(),
            )
        } else {
            OutlinedTextField(
                value = code,
                onValueChange = { code = it.filter(Char::isDigit).take(6) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                modifier = Modifier.fillMaxWidth(),
            )
        }

        if (error.isNotEmpty()) {
            Text(error, color = Color(0xFFD92D20), modifier = Modifier.padding(top = 8.dp))
        }

        val ready = if (challengeId == null) phone.length == 9 else code.length == 6
        Button(
            onClick = {
                val id = challengeId
                send {
                    if (id == null) {
                        challengeId = withContext(Dispatchers.IO) { Api.requestOtp("+998$phone") }.challengeId
                    } else {
                        Session.tokens = withContext(NonCancellable + Dispatchers.IO) {
                            Api.verifyOtp(id, code).also { Session.save(context, it) }
                        }
                    }
                }
            },
            enabled = ready && !busy,
            colors = ButtonDefaults.buttonColors(containerColor = Teal),
            modifier = Modifier.fillMaxWidth().padding(top = 16.dp).height(54.dp),
        ) {
            Text(
                when {
                    busy -> "Kuting..."
                    challengeId == null -> "Kod olish"
                    else -> "Kirish"
                }
            )
        }

        if (challengeId != null) {
            TextButton(onClick = { challengeId = null; code = ""; error = "" }, enabled = !busy) {
                Text("Raqamni o‘zgartirish", color = Teal)
            }
        }
    }
}