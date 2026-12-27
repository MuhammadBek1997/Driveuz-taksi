package uz.driveuz.driver

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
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
import java.io.ByteArrayOutputStream
import java.io.IOException

private const val SERVER = "https://api.driveuz.uz"

private object DocumentApi {
    private val client = OkHttpClient()

    private fun post(access: String, path: String, body: JSONObject): JSONObject {
        val request = Request.Builder()
            .url(SERVER + path)
            .header("Authorization", "Bearer $access")
            .post(body.toString().toRequestBody("application/json".toMediaType()))
            .build()
        client.newCall(request).execute().use { response ->
            val json = runCatching { JSONObject(response.body?.string().orEmpty()) }.getOrNull()
            if (!response.isSuccessful) {
                throw ApiException(response.code, json?.optString("code").orEmpty(), "HTTP ${response.code}")
            }
            return json ?: JSONObject()
        }
    }

    private fun authorized(context: Context, path: String, body: JSONObject): JSONObject {
        val tokens = Session.tokens ?: throw ApiException(401, "UNAUTHENTICATED", "Kirilmagan")
        try {
            return post(tokens.accessToken, path, body)
        } catch (e: ApiException) {
            if (e.code != "TOKEN_EXPIRED") throw e
        }
        val fresh = Api.refresh(tokens.refreshToken)
        Session.save(context, fresh)
        Session.tokens = fresh
        return post(fresh.accessToken, path, body)
    }

    /** 1) manzil olish, 2) rasmni yuklash, 3) hujjatni ro'yxatga olish. */
    fun sendLicence(context: Context, image: ByteArray, number: String, expiresOn: String) {
        val ticket = authorized(
            context,
            "/v1/executor/documents/upload-url",
            JSONObject().put("type", "driver_licence").put("contentType", "image/jpeg").put("size", image.size),
        )
        val address = ticket.getString("url")
        val upload = Request.Builder()
            .url(if (address.startsWith("/")) SERVER + address else address)
            .put(image.toRequestBody("image/jpeg".toMediaType()))
            .build()
        client.newCall(upload).execute().use { response ->
            if (!response.isSuccessful) throw ApiException(response.code, "UPLOAD_FAILED", "Rasm yuklanmadi")
        }
        authorized(
            context,
            "/v1/executor/documents",
            JSONObject()
                .put("type", "driver_licence")
                .put("number", number)
                .put("objectKey", ticket.getString("objectKey"))
                .put("expiresOn", expiresOn),
        )
    }
}

/** Rasmni kichraytiradi, to'g'ri buradi va JPEG qiladi. */
private fun readJpeg(context: Context, uri: Uri): ByteArray {
    fun open() = context.contentResolver.openInputStream(uri) ?: throw IOException("Rasm ochilmadi")

    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open().use { BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 2000) sample *= 2

    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    val bitmap = open().use { BitmapFactory.decodeStream(it, null, options) }
        ?: throw IOException("Rasm ochilmadi")

    val orientation = runCatching {
        open().use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1) }
    }.getOrDefault(1)
    val degrees = when (orientation) {
        ExifInterface.ORIENTATION_ROTATE_90 -> 90f
        ExifInterface.ORIENTATION_ROTATE_180 -> 180f
        ExifInterface.ORIENTATION_ROTATE_270 -> 270f
        else -> 0f
    }
    val turned = Bitmap.createBitmap(
        bitmap, 0, 0, bitmap.width, bitmap.height, Matrix().apply { postRotate(degrees) }, true,
    )
    return ByteArrayOutputStream().also { turned.compress(Bitmap.CompressFormat.JPEG, 85, it) }.toByteArray()
}

@Composable
fun LicenceGate(app: DriverApp) {
    val context = LocalContext.current.applicationContext
    val prefs = remember { context.getSharedPreferences("documents", Context.MODE_PRIVATE) }
    var done by remember { mutableStateOf(prefs.getBoolean("licence_sent", false)) }
    var skipped by remember { mutableStateOf(false) }

    if (done || skipped) {
        DriverRoot(app)
        return
    }

    val p = paint(app.dark)
    val scope = rememberCoroutineScope()
    var photo by remember { mutableStateOf<Uri?>(null) }
    var number by remember { mutableStateOf("") }
    var expires by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) {
        if (it != null) photo = it
    }

    Column(
        Modifier.fillMaxSize().background(p.canvas).safeDrawingPadding().imePadding()
            .verticalScroll(rememberScrollState()).padding(24.dp),
    ) {
        Text("Haydovchilik guvohnomasi", color = p.ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        TextButton(
            onClick = { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
            enabled = !busy,
        ) {
            Text(if (photo == null) "Rasm tanlash" else "Rasm tanlandi ✓ (almashtirish)", color = Teal)
        }

        OutlinedTextField(
            value = number,
            onValueChange = { number = it.uppercase().take(20) },
            label = { Text("Seriya va raqam (AB 1234567)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            value = expires,
            onValueChange = { expires = it.take(10) },
            label = { Text("Amal muddati (2031-05-20)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
        )

        if (error.isNotEmpty()) {
            Text(error, color = Color(0xFFD92D20), modifier = Modifier.padding(top = 8.dp))
        }

        Button(
            onClick = {
                val uri = photo ?: return@Button
                busy = true
                error = ""
                scope.launch {
                    try {
                        withContext(NonCancellable + Dispatchers.IO) {
                            DocumentApi.sendLicence(context, readJpeg(context, uri), number.trim(), expires)
                        }
                        prefs.edit().putBoolean("licence_sent", true).apply()
                        done = true
                    } catch (e: ApiException) {
                        error = "Xato ${e.status}: ${e.code}"
                    } catch (e: IOException) {
                        error = "Ulanib bo‘lmadi: ${e.message}"
                    } catch (e: Exception) {
                        error = "Xato: ${e.message}"
                    } finally {
                        busy = false
                    }
                }
            },
            enabled = !busy && photo != null && number.isNotBlank() &&
                    expires.matches(Regex("\\d{4}-\\d{2}-\\d{2}")),
            colors = ButtonDefaults.buttonColors(containerColor = Teal),
            modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
        ) {
            Text(if (busy) "Yuklanmoqda..." else "Yuborish")
        }

        TextButton(onClick = { skipped = true }, enabled = !busy) {
            Text("Keyinroq", color = p.muted)
        }
    }
}