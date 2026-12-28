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
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import java.time.LocalDate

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

/** "20052031" -> "2031-05-20"; noto'g'ri yoki o'tgan sana bo'lsa null. */
private fun isoDate(digits: String): String? {
    if (digits.length != 8) return null
    val date = runCatching {
        LocalDate.of(digits.substring(4).toInt(), digits.substring(2, 4).toInt(), digits.substring(0, 2).toInt())
    }.getOrNull()
    return date?.takeIf { it.isAfter(LocalDate.now()) }?.toString()
}

/** Raqamlar orasiga nuqtani o'zi qo'yadi. */
private val DateDots = VisualTransformation { text ->
    val out = buildString {
        text.text.forEachIndexed { i, c ->
            if (i == 2 || i == 4) append('.')
            append(c)
        }
    }
    TransformedText(
        AnnotatedString(out),
        object : OffsetMapping {
            override fun originalToTransformed(offset: Int) =
                offset + (if (offset > 2) 1 else 0) + (if (offset > 4) 1 else 0)

            override fun transformedToOriginal(offset: Int) =
                (offset - (if (offset > 2) 1 else 0) - (if (offset > 5) 1 else 0)).coerceIn(0, text.length)
        },
    )
}

@Composable
fun LicenceGate(app: DriverApp) {
    val context = LocalContext.current.applicationContext
    val prefs = remember { context.getSharedPreferences("documents", Context.MODE_PRIVATE) }
    var done by remember { mutableStateOf(prefs.getBoolean("licence_sent_v2", false)) }
    var skipped by remember { mutableStateOf(false) }

    if (done || skipped) {
        VehicleGate(app)
        return
    }

    val p = paint(app.dark)
    val scope = rememberCoroutineScope()
    var photo by remember { mutableStateOf<Uri?>(null) }
    var preview by remember { mutableStateOf<ImageBitmap?>(null) }
    var number by remember { mutableStateOf("") }
    var expires by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) {
        if (it != null) photo = it
    }

    LaunchedEffect(photo) {
        val uri = photo ?: return@LaunchedEffect
        preview = null
        preview = withContext(Dispatchers.IO) {
            runCatching {
                val bytes = readJpeg(context, uri)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size).asImageBitmap()
            }.getOrNull()
        }
    }

    Column(
        Modifier.fillMaxSize().background(p.canvas).safeDrawingPadding().imePadding()
            .verticalScroll(rememberScrollState()).padding(24.dp),
    ) {
        Text("Haydovchilik guvohnomasi", color = p.ink, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        // Rasm qutisi: butun quti bosiladi.
        Box(
            Modifier.fillMaxWidth().padding(vertical = 16.dp).height(200.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(p.card)
                .border(2.dp, Teal, RoundedCornerShape(16.dp))
                .clickable(enabled = !busy) {
                    picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                },
            contentAlignment = Alignment.Center,
        ) {
            val image = preview
            if (image == null) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("+", color = Teal, fontSize = 40.sp)
                    Text("Guvohnoma rasmini yuklang", color = p.ink, fontWeight = FontWeight.Bold)
                    Text("Shu yerga bosing", color = p.muted)
                }
            } else {
                Image(image, contentDescription = null, modifier = Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
            }
        }
        if (preview != null) Text("Almashtirish uchun rasm ustiga bosing", color = p.muted)

        OutlinedTextField(
            value = number,
            onValueChange = { number = it.uppercase().take(20) },
            label = { Text("Seriya va raqam (AB 1234567)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            value = expires,
            onValueChange = { expires = it.filter(Char::isDigit).take(8) },
            label = { Text("Amal qilish muddati (kun.oy.yil)") },
            placeholder = { Text("20.05.2031") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            visualTransformation = DateDots,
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
                            DocumentApi.sendLicence(context, readJpeg(context, uri), number.trim(), isoDate(expires)!!)
                        }
                        prefs.edit().putBoolean("licence_sent_v2", true).apply()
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
                isoDate(expires) != null,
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