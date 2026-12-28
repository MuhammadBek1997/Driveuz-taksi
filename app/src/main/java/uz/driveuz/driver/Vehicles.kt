package uz.driveuz.driver

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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

private object VehicleApi {
    private val client = OkHttpClient()

    private fun post(access: String, body: JSONObject) {
        val request = Request.Builder()
            .url("https://api.driveuz.uz/v1/executor/vehicles")
            .header("Authorization", "Bearer $access")
            .post(body.toString().toRequestBody("application/json".toMediaType()))
            .build()
        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                val json = runCatching { JSONObject(response.body?.string().orEmpty()) }.getOrNull()
                throw ApiException(response.code, json?.optString("code").orEmpty(), "HTTP ${response.code}")
            }
        }
    }

    fun add(context: Context, body: JSONObject) {
        val tokens = Session.tokens ?: throw ApiException(401, "UNAUTHENTICATED", "Kirilmagan")
        try {
            return post(tokens.accessToken, body)
        } catch (e: ApiException) {
            if (e.code != "TOKEN_EXPIRED") throw e
        }
        val fresh = Api.refresh(tokens.refreshToken)
        Session.save(context, fresh)
        Session.tokens = fresh
        post(fresh.accessToken, body)
    }
}

@Composable
fun VehicleGate(app: DriverApp) {
    val context = LocalContext.current.applicationContext
    val prefs = remember { context.getSharedPreferences("documents", Context.MODE_PRIVATE) }
    var done by remember { mutableStateOf(prefs.getBoolean("vehicle_sent", false)) }
    var skipped by remember { mutableStateOf(false) }

    if (done || skipped) {
        DriverRoot(app)
        return
    }

    val p = paint(app.dark)
    val scope = rememberCoroutineScope()
    var plate by remember { mutableStateOf("") }
    var make by remember { mutableStateOf("") }
    var model by remember { mutableStateOf("") }
    var color by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }

    @Composable
    fun field(label: String, value: String, change: (String) -> Unit) {
        OutlinedTextField(
            value = value,
            onValueChange = { change(it.take(30)) },
            label = { Text(label) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
        )
    }

    Column(
        Modifier.fillMaxSize().background(p.canvas).safeDrawingPadding().imePadding()
            .verticalScroll(rememberScrollState()).padding(24.dp),
    ) {
        Text("Mashina ma’lumotlari", color = p.ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        field("Davlat raqami (01 A 123 BC)", plate) { plate = it.uppercase() }
        field("Marka (Chevrolet)", make) { make = it }
        field("Model (Cobalt)", model) { model = it }
        field("Rang (White)", color) { color = it }

        if (error.isNotEmpty()) {
            Text(error, color = Color(0xFFD92D20), modifier = Modifier.padding(top = 8.dp))
        }

        Button(
            onClick = {
                busy = true
                error = ""
                val body = JSONObject()
                    .put("plate", plate.trim())
                    .put("make", make.trim())
                    .put("model", model.trim())
                    .put("color", color.trim())
                    .put("vehicleClass", "economy")
                scope.launch {
                    try {
                        withContext(NonCancellable + Dispatchers.IO) { VehicleApi.add(context, body) }
                        prefs.edit().putBoolean("vehicle_sent", true).apply()
                        done = true
                    } catch (e: ApiException) {
                        error = if (e.code == "VEHICLE_IN_USE") {
                            "Bu davlat raqami allaqachon ro‘yxatda"
                        } else {
                            "Xato ${e.status}: ${e.code}"
                        }
                    } catch (e: IOException) {
                        error = "Internetga ulanib bo‘lmadi"
                    } finally {
                        busy = false
                    }
                }
            },
            enabled = !busy && listOf(plate, make, model, color).all { it.isNotBlank() },
            colors = ButtonDefaults.buttonColors(containerColor = Teal),
            modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
        ) {
            Text(if (busy) "Yuborilmoqda..." else "Saqlash")
        }

        TextButton(onClick = { skipped = true }, enabled = !busy) {
            Text("Keyinroq", color = p.muted)
        }
    }
}