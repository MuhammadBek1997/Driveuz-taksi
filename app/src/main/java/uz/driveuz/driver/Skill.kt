package uz.driveuz.driver

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException

/** Test server uchun Yangiyer. Boshqa hududlar qo'shilganda tanlanadigan bo'ladi. */
private const val REGION_ID = "01a24bc8-bd73-741a-91fb-d8fcfd8b023e"

private object SkillApi {
    private val client = OkHttpClient()

    private fun post(access: String) {
        val body = JSONObject().put("skill", "taxi").put("regionId", REGION_ID)
        val request = Request.Builder()
            .url("https://api.driveuz.uz/v1/executor/skills")
            .header("Authorization", "Bearer $access")
            .post(body.toString().toRequestBody("application/json".toMediaType()))
            .build()
        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                val json = runCatching { JSONObject(response.body?.string().orEmpty()) }.getOrNull()
                val missing = json?.optJSONObject("details")?.optJSONArray("missing")?.toString().orEmpty()
                throw ApiException(response.code, json?.optString("code").orEmpty(), missing)
            }
        }
    }

    fun apply(context: Context) {
        val tokens = Session.tokens ?: throw ApiException(401, "UNAUTHENTICATED", "Kirilmagan")
        try {
            return post(tokens.accessToken)
        } catch (e: ApiException) {
            if (e.code != "TOKEN_EXPIRED") throw e
        }
        val fresh = Api.refresh(tokens.refreshToken)
        Session.save(context, fresh)
        Session.tokens = fresh
        post(fresh.accessToken)
    }
}

@Composable
fun SkillGate(app: DriverApp) {
    val context = LocalContext.current.applicationContext
    val scope = rememberCoroutineScope()
    var sent by remember { mutableStateOf(false) }
    var skipped by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }

    if (skipped) {
        DriverRoot(app)
        return
    }

    val p = paint(app.dark)
    Column(
        Modifier.fillMaxSize().background(p.canvas).safeDrawingPadding().padding(24.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text(
            if (sent) "Ariza yuborildi. Tekshirilmoqda" else "Taksi xizmatiga ariza (Yangiyer)",
            color = p.ink,
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
        )
        if (message.isNotEmpty()) {
            Text(message, color = p.muted, modifier = Modifier.padding(top = 8.dp))
        }
        if (!sent) {
            Button(
                onClick = {
                    busy = true
                    message = ""
                    scope.launch {
                        try {
                            withContext(NonCancellable + Dispatchers.IO) { SkillApi.apply(context) }
                            sent = true
                        } catch (e: ApiException) {
                            when (e.code) {
                                "INVALID_TRANSITION" -> sent = true
                                "REQUIREMENTS_NOT_MET" -> message = "Yetishmayotgan hujjatlar: ${e.message}"
                                else -> message = "Xato ${e.status}: ${e.code}"
                            }
                        } catch (e: IOException) {
                            message = "Internetga ulanib bo‘lmadi"
                        } finally {
                            busy = false
                        }
                    }
                },
                enabled = !busy,
                colors = ButtonDefaults.buttonColors(containerColor = Teal),
                modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
            ) {
                Text(if (busy) "Yuborilmoqda..." else "Ariza yuborish")
            }
            TextButton(onClick = { skipped = true }, enabled = !busy) {
                Text("Keyinroq", color = p.muted)
            }
        }
    }
}