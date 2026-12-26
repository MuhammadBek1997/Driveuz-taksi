package uz.driveuz.driver

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException

private const val BASE_URL = "https://api.driveuz.uz"

/** Server qaytargan xato. UI faqat `code` ga qarab qaror qiladi. */
class ApiException(val status: Int, val code: String, message: String) : IOException(message)

data class OtpChallenge(val challengeId: String, val retryAfterSec: Int)

data class Tokens(val accessToken: String, val refreshToken: String, val expiresIn: Int)

/** Funksiyalar tarmoqni kutadi: faqat Dispatchers.IO ichida chaqiring. */
object Api {
    private val client = OkHttpClient()
    private val json = "application/json".toMediaType()

    /** phone: +998XXXXXXXXX */
    fun requestOtp(phone: String): OtpChallenge {
        val res = post("/v1/auth/otp/request", JSONObject().put("phone", phone))
        return OtpChallenge(res.getString("challengeId"), res.getInt("retryAfterSec"))
    }

    fun verifyOtp(challengeId: String, code: String): Tokens {
        val body = JSONObject()
            .put("challengeId", challengeId)
            .put("code", code)
            .put("audience", "executor")
        return tokens(post("/v1/auth/otp/verify", body))
    }

    /** Bir vaqtda faqat bitta refresh: eski token qayta yuborilsa, sessiya yopiladi. */
    @Synchronized
    fun refresh(refreshToken: String): Tokens =
        tokens(post("/v1/auth/refresh", JSONObject().put("refreshToken", refreshToken)))

    private fun tokens(res: JSONObject) = Tokens(
        res.getString("accessToken"),
        res.getString("refreshToken"),
        res.getInt("expiresIn")
    )

    private fun post(path: String, body: JSONObject): JSONObject {
        val request = Request.Builder()
            .url(BASE_URL + path)
            .post(body.toString().toRequestBody(json))
            .build()

        client.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            val result = runCatching { JSONObject(text) }.getOrNull()
            if (!response.isSuccessful) {
                throw ApiException(
                    response.code,
                    result?.optString("code").orEmpty(),
                    result?.optString("message") ?: "HTTP ${response.code}"
                )
            }
            return result ?: throw IOException("Server javobi JSON emas")
        }
    }
}