package com.dkl.charactercreator

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialException
import androidx.browser.customtabs.CustomTabsIntent
import androidx.webkit.WebViewAssetLoader
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    companion object {
        private const val REMOTE_BASE_URL = "https://dekiel666.github.io/char_dkl22/"
        private const val PREFS_NAME = "ota_web_cache"
        private const val KEY_INDEX_ETAG = "index_etag"
        private const val KEY_INDEX_SHA = "index_sha"
        private const val KEY_TEMPLATE_ETAG = "template_etag"
        private const val KEY_APK_ASSET_SHA = "apk_asset_sha"
        private const val KEY_PENDING_SAVE_NAME = "pending_save_name"
    }

    private lateinit var webView: WebView
    private lateinit var webCacheDir: File
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingSaveBytes: ByteArray? = null
    private var pendingSaveName: String = "character"
    private var awaitingCustomTabOAuth: Boolean = false
    private var pendingOAuthCallbackUrl: String? = null
    private var webPageLoaded: Boolean = false
    private val mainHandler = Handler(Looper.getMainLooper())

    private val openFileLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = pendingFileCallback
        pendingFileCallback = null
        if (callback == null) return@registerForActivityResult
        val uri = if (result.resultCode == Activity.RESULT_OK) result.data?.data else null
        callback.onReceiveValue(if (uri != null) arrayOf(uri) else null)
    }

    private val pickPortraitLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uri = if (result.resultCode == Activity.RESULT_OK) result.data?.data else null
        if (uri == null) {
            deliverNativePortraitResult(null, null)
            return@registerForActivityResult
        }
        ioExecutor.execute {
            try {
                val dataUrl = decodeAndCompressPortrait(uri)
                deliverNativePortraitResult(dataUrl, null)
            } catch (e: Exception) {
                deliverNativePortraitResult(null, e.message ?: "Could not load selected image.")
            }
        }
    }

    private val saveFileLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val cacheFile = File(cacheDir, "pending_export.bin")
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val bytes = pendingSaveBytes ?: if (cacheFile.isFile && cacheFile.length() > 0L) {
            try { cacheFile.readBytes() } catch (_: Exception) { null }
        } else null
        val name = pendingSaveName.ifBlank { prefs.getString(KEY_PENDING_SAVE_NAME, "character") ?: "character" }
        pendingSaveBytes = null
        try { if (cacheFile.exists()) cacheFile.delete() } catch (_: Exception) {}
        if (result.resultCode != Activity.RESULT_OK) return@registerForActivityResult
        if (bytes == null || bytes.isEmpty()) {
            Toast.makeText(this, "Save failed: export data was empty.", Toast.LENGTH_LONG).show()
            return@registerForActivityResult
        }
        val uri = result.data?.data ?: return@registerForActivityResult
        try {
            var wrote = false
            try {
                contentResolver.openFileDescriptor(uri, "wt")?.use { pfd ->
                    FileOutputStream(pfd.fileDescriptor).use { fos ->
                        fos.write(bytes)
                        fos.flush()
                        try { pfd.fileDescriptor.sync() } catch (_: Exception) {}
                    }
                    wrote = true
                }
            } catch (_: Exception) {
                wrote = false
            }
            if (!wrote) {
                val stream = contentResolver.openOutputStream(uri, "wt")
                    ?: contentResolver.openOutputStream(uri)
                    ?: throw IllegalStateException("Unable to open destination file.")
                stream.use { out ->
                    out.write(bytes)
                    out.flush()
                }
            }
            val kb = if (bytes.size >= 1024) "${(bytes.size + 512) / 1024} KB" else "${bytes.size} B"
            Toast.makeText(this, "Saved $name ($kb)", Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            Toast.makeText(this, "Save failed: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.parseColor("#120f0d")),
            navigationBarStyle = SystemBarStyle.dark(Color.parseColor("#1b1714"))
        )
        super.onCreate(savedInstanceState)

        webCacheDir = File(filesDir, "web").apply { mkdirs() }
        invalidateCacheIfApkUpdated()

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#120f0d"))
        }

        val bundledAssets = WebViewAssetLoader.AssetsPathHandler(this)
        val hybridHandler = WebViewAssetLoader.PathHandler { path ->
            serveCachedOrNull(path) ?: bundledAssets.handle(path)
        }
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", hybridHandler)
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#1b1714"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = true
            settings.builtInZoomControls = false
            settings.displayZoomControls = false

            addJavascriptInterface(AndroidBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    super.onPageFinished(view, url)
                    webPageLoaded = true
                    val pending = pendingOAuthCallbackUrl
                    if (pending != null) {
                        pendingOAuthCallbackUrl = null
                        deliverCustomTabCallback(pending)
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView,
                    filePathCallback: ValueCallback<Array<Uri>>,
                    fileChooserParams: FileChooserParams
                ): Boolean {
                    pendingFileCallback?.onReceiveValue(null)
                    pendingFileCallback = filePathCallback
                    val accepts = fileChooserParams.acceptTypes
                        .flatMap { it.split(",") }
                        .map { it.trim() }
                        .filter { it.isNotBlank() }
                    val wantsImage = accepts.any {
                        it.startsWith("image/", ignoreCase = true) ||
                        it.equals(".jpg", ignoreCase = true) ||
                        it.equals(".jpeg", ignoreCase = true) ||
                        it.equals(".png", ignoreCase = true) ||
                        it.equals(".webp", ignoreCase = true)
                    }
                    val intent = if (wantsImage) {
                        Intent(Intent.ACTION_GET_CONTENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            type = "image/*"
                        }
                    } else {
                        Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            type = "*/*"
                            putExtra(
                                Intent.EXTRA_MIME_TYPES,
                                arrayOf("application/json", "text/plain", "application/octet-stream")
                            )
                        }
                    }
                    return try {
                        openFileLauncher.launch(intent)
                        true
                    } catch (e: Exception) {
                        pendingFileCallback = null
                        false
                    }
                }

                override fun onJsAlert(
                    view: WebView,
                    url: String?,
                    message: String?,
                    result: JsResult
                ): Boolean {
                    AlertDialog.Builder(this@MainActivity)
                        .setMessage(message ?: "")
                        .setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }
                        .setOnCancelListener { result.cancel() }
                        .show()
                    return true
                }

                override fun onJsConfirm(
                    view: WebView,
                    url: String?,
                    message: String?,
                    result: JsResult
                ): Boolean {
                    AlertDialog.Builder(this@MainActivity)
                        .setMessage(message ?: "")
                        .setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }
                        .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }
                        .setOnCancelListener { result.cancel() }
                        .show()
                    return true
                }
            }
        }

        root.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        setContentView(root)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        handleOAuthIntent(intent)
        webView.loadUrl("https://appassets.androidplatform.net/assets/index.html")
        checkForWebUpdates()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleOAuthIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        if (awaitingCustomTabOAuth) {
            mainHandler.postDelayed({
                if (awaitingCustomTabOAuth && !isFinishing && !isDestroyed) {
                    awaitingCustomTabOAuth = false
                    webView.evaluateJavascript("window.__onNativeOAuthCancelled && window.__onNativeOAuthCancelled();", null)
                }
            }, 800)
        }
    }

    private fun handleOAuthIntent(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme != "dklchar" || data.host != "oauth") return
        val cb = data.getQueryParameter("cb")?.trim() ?: return
        if (!cb.startsWith(REMOTE_BASE_URL)) return
        awaitingCustomTabOAuth = false
        if (webPageLoaded) {
            deliverCustomTabCallback(cb)
        } else {
            pendingOAuthCallbackUrl = cb
        }
    }

    private fun deliverCustomTabCallback(callbackUrl: String) {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            val cbJs = JSONObject.quote(callbackUrl)
            webView.evaluateJavascript("window.__onNativeOAuthCallback && window.__onNativeOAuthCallback($cbJs);", null)
        }
    }

    override fun onDestroy() {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = null
        ioExecutor.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }

    private fun serveCachedOrNull(relPath: String): WebResourceResponse? {
        val clean = relPath.trimStart('/')
        if (clean.isEmpty() || clean.contains("..")) return null
        val target = File(webCacheDir, clean)
        if (!target.canonicalPath.startsWith(webCacheDir.canonicalPath + File.separator)) return null
        if (!target.isFile || target.length() <= 0L) return null
        val mime = when {
            clean.endsWith(".html", ignoreCase = true) -> "text/html"
            clean.endsWith(".js", ignoreCase = true) -> "application/javascript"
            clean.endsWith(".css", ignoreCase = true) -> "text/css"
            clean.endsWith(".xlsx", ignoreCase = true) ->
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            else -> "application/octet-stream"
        }
        val encoding = if (mime.startsWith("text/") || mime == "application/javascript") "utf-8" else null
        return try {
            WebResourceResponse(mime, encoding, FileInputStream(target))
        } catch (_: Exception) {
            null
        }
    }

    private fun invalidateCacheIfApkUpdated() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val bundledSha = try {
            assets.open("index.html").use { sha256(it.readBytes()) }
        } catch (_: Exception) {
            return
        }
        val prevApkSha = prefs.getString(KEY_APK_ASSET_SHA, null)
        if (prevApkSha != bundledSha) {
            webCacheDir.listFiles()?.forEach { it.deleteRecursively() }
            prefs.edit()
                .putString(KEY_APK_ASSET_SHA, bundledSha)
                .putString(KEY_INDEX_SHA, bundledSha)
                .remove(KEY_INDEX_ETAG)
                .remove(KEY_TEMPLATE_ETAG)
                .apply()
        }
    }

    private fun checkForWebUpdates() {
        ioExecutor.execute {
            val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            var indexUpdated = false

            // 1. Check index.html
            val indexRes = fetchIfChanged(
                "${REMOTE_BASE_URL}index.html",
                prefs.getString(KEY_INDEX_ETAG, null)
            )
            if (indexRes != null) {
                val text = String(indexRes.bytes, Charsets.UTF_8)
                val looksValid = text.contains("<!DOCTYPE html>", ignoreCase = true) &&
                    text.contains("const DATA =")
                if (looksValid) {
                    val newSha = sha256(indexRes.bytes)
                    val curSha = prefs.getString(KEY_INDEX_SHA, null)
                    val editor = prefs.edit()
                    if (indexRes.etag != null) editor.putString(KEY_INDEX_ETAG, indexRes.etag)
                    if (newSha != curSha) {
                        writeAtomic(File(webCacheDir, "index.html"), indexRes.bytes)
                        editor.putString(KEY_INDEX_SHA, newSha)
                        indexUpdated = true
                    }
                    editor.apply()
                }
            }

            // 2. Check Character_Template.xlsx (ZIP magic bytes: PK\x03\x04)
            val tplRes = fetchIfChanged(
                "${REMOTE_BASE_URL}Character_Template.xlsx",
                prefs.getString(KEY_TEMPLATE_ETAG, null)
            )
            if (tplRes != null && tplRes.bytes.size > 4 &&
                tplRes.bytes[0] == 0x50.toByte() && tplRes.bytes[1] == 0x4B.toByte()
            ) {
                writeAtomic(File(webCacheDir, "Character_Template.xlsx"), tplRes.bytes)
                if (tplRes.etag != null) {
                    prefs.edit().putString(KEY_TEMPLATE_ETAG, tplRes.etag).apply()
                }
            }

            if (indexUpdated && !isFinishing && !isDestroyed) {
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    AlertDialog.Builder(this)
                        .setTitle("Update ready")
                        .setMessage("A newer version of Character Creator was downloaded. Reload now to apply it? (Your character is safely saved.)")
                        .setPositiveButton("Reload now") { _, _ -> webView.reload() }
                        .setNegativeButton("Later", null)
                        .show()
                }
            }
        }
    }

    private data class FetchResult(val bytes: ByteArray, val etag: String?)

    private fun fetchIfChanged(urlStr: String, etag: String?): FetchResult? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                connectTimeout = 6000
                readTimeout = 10000
                useCaches = false
                if (!etag.isNullOrBlank()) setRequestProperty("If-None-Match", etag)
            }
            val code = conn.responseCode
            if (code == HttpURLConnection.HTTP_OK) {
                val bytes = conn.inputStream.use { it.readBytes() }
                FetchResult(bytes, conn.getHeaderField("ETag"))
            } else {
                null
            }
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
    }

    private fun writeAtomic(dest: File, bytes: ByteArray) {
        dest.parentFile?.mkdirs()
        val tmp = File(dest.parentFile, "${dest.name}.tmp")
        tmp.writeBytes(bytes)
        if (!tmp.renameTo(dest)) {
            tmp.copyTo(dest, overwrite = true)
            tmp.delete()
        }
    }

    private fun sha256(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return digest.joinToString("") { "%02x".format(it) }
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun saveFile(filename: String, mimeType: String, base64Data: String) {
            runOnUiThread {
                try {
                    val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                    if (bytes.isEmpty()) {
                        Toast.makeText(this@MainActivity, "Nothing to save (empty file).", Toast.LENGTH_LONG).show()
                        return@runOnUiThread
                    }
                    pendingSaveBytes = bytes
                    pendingSaveName = filename
                    try {
                        writeAtomic(File(cacheDir, "pending_export.bin"), bytes)
                        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                            .edit().putString(KEY_PENDING_SAVE_NAME, filename).apply()
                    } catch (_: Exception) {}
                    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = mimeType.ifBlank { "application/octet-stream" }
                        putExtra(Intent.EXTRA_TITLE, filename)
                    }
                    saveFileLauncher.launch(intent)
                } catch (e: Exception) {
                    Toast.makeText(
                        this@MainActivity,
                        "Could not prepare file: ${e.message}",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }

        @JavascriptInterface
        fun pickPortrait() {
            runOnUiThread {
                try {
                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        type = "image/*"
                    }
                    pickPortraitLauncher.launch(Intent.createChooser(intent, "Select Portrait Image"))
                } catch (e: Exception) {
                    deliverNativePortraitResult(null, e.message ?: "Could not open image picker.")
                }
            }
        }

        @JavascriptInterface
        fun setKeepScreenOn(enabled: Boolean) {
            runOnUiThread {
                if (enabled) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }

        @JavascriptInterface
        fun printPage(jobName: String) {
            runOnUiThread {
                val printManager = getSystemService(Context.PRINT_SERVICE) as? PrintManager
                if (printManager == null) {
                    Toast.makeText(this@MainActivity, "Printing unavailable", Toast.LENGTH_SHORT).show()
                    return@runOnUiThread
                }
                val title = jobName.ifBlank { getString(R.string.app_name) }
                val adapter = webView.createPrintDocumentAdapter(title)
                val attrs = PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .build()
                printManager.print(title, adapter, attrs)
            }
        }

        @JavascriptInterface
        fun openCustomTabAuth(authUrl: String) {
            runOnUiThread {
                val url = authUrl.trim()
                if (!url.startsWith("https://")) {
                    deliverNativeGoogleResult(null, "Invalid Google Sign-In URL.")
                    return@runOnUiThread
                }
                try {
                    awaitingCustomTabOAuth = true
                    val uri = Uri.parse(url)
                    try {
                        val customTabsIntent = CustomTabsIntent.Builder()
                            .setShowTitle(true)
                            .build()
                        customTabsIntent.launchUrl(this@MainActivity, uri)
                    } catch (_: Exception) {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    }
                } catch (e: Exception) {
                    awaitingCustomTabOAuth = false
                    deliverNativeGoogleResult(null, e.message ?: "Could not open browser for Google Sign-In.")
                }
            }
        }

        @JavascriptInterface
        fun signInWithGoogle(webClientId: String) {
            runOnUiThread {
                val clientId = webClientId.trim()
                if (clientId.isEmpty()) {
                    deliverNativeGoogleResult(null, "Missing Google Web Client ID.")
                    return@runOnUiThread
                }
                try {
                    val credentialManager = CredentialManager.create(this@MainActivity)
                    val googleIdOption = GetGoogleIdOption.Builder()
                        .setFilterByAuthorizedAccounts(false)
                        .setServerClientId(clientId)
                        .build()
                    val request = GetCredentialRequest.Builder()
                        .addCredentialOption(googleIdOption)
                        .build()
                    credentialManager.getCredentialAsync(
                        context = this@MainActivity,
                        request = request,
                        cancellationSignal = null,
                        executor = mainExecutor,
                        callback = object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                            override fun onResult(result: GetCredentialResponse) {
                                val cred = result.credential
                                if (cred is CustomCredential && cred.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                                    try {
                                        val googleCred = GoogleIdTokenCredential.createFrom(cred.data)
                                        deliverNativeGoogleResult(googleCred.idToken, null)
                                    } catch (e: Exception) {
                                        deliverNativeGoogleResult(null, e.message ?: "Failed to parse Google token.")
                                    }
                                } else {
                                    deliverNativeGoogleResult(null, "Unexpected credential type returned.")
                                }
                            }

                            override fun onError(e: GetCredentialException) {
                                deliverNativeGoogleResult(null, e.message ?: "Google Sign-In cancelled.")
                            }
                        }
                    )
                } catch (e: Exception) {
                    deliverNativeGoogleResult(null, e.message ?: "Google Sign-In failed to start.")
                }
            }
        }
    }

    private fun decodeAndCompressPortrait(uri: Uri): String {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
            throw IllegalArgumentException("Unsupported or unreadable image.")
        }
        var sample = 1
        val maxDim = maxOf(bounds.outWidth, bounds.outHeight)
        while (maxDim / sample > 960) sample *= 2
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sample }
        val src = contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, decodeOpts) }
            ?: throw IllegalArgumentException("Could not decode image.")
        try {
            val side = minOf(src.width, src.height)
            val sx = (src.width - side) / 2
            val sy = (src.height - side) / 2
            val cropped = Bitmap.createBitmap(src, sx, sy, side, side)
            val targetSize = 240
            val outBmp = Bitmap.createBitmap(targetSize, targetSize, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(outBmp)
            canvas.drawColor(Color.parseColor("#1b1815"))
            val scaled = Bitmap.createScaledBitmap(cropped, targetSize, targetSize, true)
            canvas.drawBitmap(scaled, 0f, 0f, null)
            if (cropped !== src) cropped.recycle()
            if (scaled !== cropped) scaled.recycle()
            var q = 80
            var bytes: ByteArray
            do {
                val baos = ByteArrayOutputStream()
                outBmp.compress(Bitmap.CompressFormat.JPEG, q, baos)
                bytes = baos.toByteArray()
                q -= 14
            } while (bytes.size > 22000 && q >= 40)
            outBmp.recycle()
            val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
            return "data:image/jpeg;base64,$b64"
        } finally {
            if (!src.isRecycled) src.recycle()
        }
    }

    private fun deliverNativePortraitResult(dataUrl: String?, errorMsg: String?) {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            val urlJs = if (dataUrl != null) JSONObject.quote(dataUrl) else "null"
            val errJs = if (errorMsg != null) JSONObject.quote(errorMsg) else "null"
            webView.evaluateJavascript("window.__onNativePortraitPicked && window.__onNativePortraitPicked($urlJs, $errJs);", null)
        }
    }

    private fun deliverNativeGoogleResult(idToken: String?, errorMsg: String?) {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            val tokJs = if (idToken != null) JSONObject.quote(idToken) else "null"
            val errJs = if (errorMsg != null) JSONObject.quote(errorMsg) else "null"
            webView.evaluateJavascript("window.__onNativeGoogleSignIn && window.__onNativeGoogleSignIn($tokJs, $errJs);", null)
        }
    }
}
