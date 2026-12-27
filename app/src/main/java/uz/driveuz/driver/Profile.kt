package uz.driveuz.driver

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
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

data class Profile(val displayName: String, val status: String)

private object ProfileApi {
    private val client = OkHttpClient()
    private const val URL = "https://api.driveuz.uz/v1/executor/profile"

    /** name == null bo'lsa o'qiydi, aks holda yaratadi yoki yangilaydi. */
    private fun call(access: String, name: String?): Profile {
        val request = Request.Builder().url(URL).header("Authorization", "Bearer $access")
        if (name != null) {
            val body = JSONObject().put("displayName", name).toString()
            request.put(body.toRequestBody("application/json".toMediaType()))
        }
        client.newCall(request.build()).execute().use { response ->
            val json = runCatching { JSONObject(response.body?.string().orEmpty()) }.getOrNull()
            if (!response.isSuccessful) {
                throw ApiException(response.code, json?.optString("code").orEmpty(), "HTTP ${response.code}")
            }
            if (json == null) throw IOException("Server javobi JSON emas")
            return Profile(json.getString("displayName"), json.getString("status"))
        }
    }

    /** Access token 15 daqiqada eskiradi: bir marta yangilab, so'rovni takrorlaydi. */
    @Synchronized
    fun send(context: Context, name: String?): Profile {
        val tokens = Session.tokens ?: throw ApiException(401, "UNAUTHENTICATED", "Kirilmagan")
        try {
            return call(tokens.accessToken, name)
        } catch (e: ApiException) {
            if (e.code != "TOKEN_EXPIRED") throw e
        }
        val fresh = Api.refresh(tokens.refreshToken)
        Session.save(context, fresh)
        Session.tokens = fresh
        return call(fresh.accessToken, name)
    }
}

@Composable
fun ProfileGate(app: DriverApp) {
    val p = paint(app.dark)
    val context = LocalContext.current.applicationContext
    val scope = rememberCoroutineScope()
    var profile by remember { mutableStateOf<Profile?>(null) }
    var needName by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }

    fun load(newName: String? = null) {
        busy = true
        error = ""
        scope.launch {
            try {
                val result = withContext(NonCancellable + Dispatchers.IO) { ProfileApi.send(context, newName) }
                if (result.status == "approved") app.home()
                profile = result
                needName = false
            } catch (e: ApiException) {
                when {
                    e.status == 404 && newName == null -> needName = true
                    e.status == 401 -> {
                        Session.clear(context)
                        Session.tokens = null
                    }
                    else -> error = "Xato ${e.status}: ${e.code}"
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

    LaunchedEffect(Unit) { load() }

    val status = profile?.status
    if (status == "draft" || status == "approved") {
        if (status == "draft") LicenceGate(app) else DriverRoot(app)
        return
    }

    Column(
        Modifier.fillMaxSize().background(p.canvas).safeDrawingPadding().imePadding().padding(24.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text(
            when {
                status == "pending" -> "Arizangiz tekshirilmoqda"
                status == "blocked" -> "Akkaunt bloklangan. Qo‘llab-quvvatlashga murojaat qiling"
                status != null -> "Noma’lum holat: $status"
                needName -> "Ismingizni kiriting"
                else -> "Profil yuklanmoqda"
            },
            color = p.ink,
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
        )

        if (needName) {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it.take(60) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
            )
        }

        if (error.isNotEmpty()) {
            Text(error, color = Color(0xFFD92D20), modifier = Modifier.padding(top = 8.dp))
        }

        Button(
            onClick = { load(if (needName) name.trim() else null) },
            enabled = !busy && (!needName || name.isNotBlank()),
            colors = ButtonDefaults.buttonColors(containerColor = Teal),
            modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
        ) {
            Text(if (busy) "Kuting..." else if (needName) "Saqlash" else "Qayta tekshirish")
        }
    }
}