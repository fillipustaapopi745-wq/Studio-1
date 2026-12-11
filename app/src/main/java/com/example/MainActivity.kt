package com.example

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.ui.theme.MyApplicationTheme
import com.example.ui.theme.PrismBackground
import com.example.ui.theme.PrismPrimary
import com.example.ui.theme.PrismSurface
import com.example.ui.theme.PrismOnSurfaceDim
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream

private const val APP_HOST = "prismfx.app"
private const val APP_HOME_URL = "https://$APP_HOST/index.html"

class MainActivity : ComponentActivity() {

  private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

  private val fileChooserLauncher =
    registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      val uris: Array<Uri>? =
        if (result.resultCode == RESULT_OK) {
          result.data?.clipData?.let { clipData ->
            Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
          } ?: result.data?.data?.let { arrayOf(it) }
        } else {
          null
        }
      fileUploadCallback?.onReceiveValue(uris)
      fileUploadCallback = null
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent {
      MyApplicationTheme {
        PrismAppScreen(
          onOpenFileChooser = { callback, intent ->
            fileUploadCallback?.onReceiveValue(null)
            fileUploadCallback = callback
            fileChooserLauncher.launch(intent)
          }
        )
      }
    }
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PrismAppScreen(
  onOpenFileChooser: (ValueCallback<Array<Uri>>, Intent) -> Unit,
) {
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current
  val webViewRef = remember { arrayOfNulls<WebView>(1) }
  val cameraController = remember { NativeCameraController(context.applicationContext) }
  var canGoBack by remember { mutableStateOf(false) }
  var isPageLoaded by remember { mutableStateOf(false) }
  var reloadKey by remember { mutableIntStateOf(0) }
  var crashCount by remember { mutableIntStateOf(0) }
  var hasFatalCrash by remember { mutableStateOf(false) }
  var pendingPermissionRequest by remember { mutableStateOf<PermissionRequest?>(null) }
  var pendingCameraFacing by remember { mutableStateOf<String?>(null) }

  fun startCameraWithController(facing: String) {
    cameraController.start(
      lifecycleOwner = lifecycleOwner,
      facing = facing,
      onReady = {
        Handler(Looper.getMainLooper()).post {
          webViewRef[0]?.evaluateJavascript(
            "if (typeof window.onNativeCameraReady === 'function') { window.onNativeCameraReady(); }",
            null
          )
        }
      },
      onUnavailable = { reason ->
        Log.w("MainActivity", "Native camera unavailable: $reason")
        Handler(Looper.getMainLooper()).post {
          webViewRef[0]?.evaluateJavascript(
            "if (typeof window.onNativeCameraUnavailable === 'function') { window.onNativeCameraUnavailable(); }",
            null
          )
        }
      }
    )
  }

  // Contextual runtime permissions launcher triggered when Live Camera / Audio is requested
  val permissionsLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.RequestMultiplePermissions()
  ) { perms ->
    val cameraGranted = (perms[Manifest.permission.CAMERA] ?: false) ||
      ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    val audioGranted = (perms[Manifest.permission.RECORD_AUDIO] ?: false) ||
      ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    val requestedFacing = pendingCameraFacing
    pendingCameraFacing = null
    if (requestedFacing != null) {
      if (cameraGranted) {
        startCameraWithController(requestedFacing)
      } else {
        Toast.makeText(context, "Camera permission denied — using demo filter feed", Toast.LENGTH_SHORT).show()
        webViewRef[0]?.evaluateJavascript(
          "if (typeof window.onNativeCameraDenied === 'function') { window.onNativeCameraDenied(); }",
          null
        )
      }
    }

    val req = pendingPermissionRequest
    pendingPermissionRequest = null
    if (req != null) {
      val allowed = req.resources.filter { res ->
        when (res) {
          PermissionRequest.RESOURCE_VIDEO_CAPTURE -> cameraGranted
          PermissionRequest.RESOURCE_AUDIO_CAPTURE -> audioGranted
          else -> false
        }
      }.toTypedArray()

      try {
        if (allowed.isNotEmpty()) {
          req.grant(allowed)
        } else {
          req.deny()
        }
      } catch (e: Exception) {
        Log.w("MainActivity", "Deferred PermissionRequest error", e)
      }
      if (!cameraGranted && requestedFacing == null) {
        Toast.makeText(context, "Camera permission denied — using demo filter feed", Toast.LENGTH_SHORT).show()
      }
    }
  }

  DisposableEffect(cameraController) {
    onDispose {
      cameraController.release()
    }
  }

  BackHandler(enabled = canGoBack) {
    webViewRef[0]?.goBack()
  }

  Scaffold(
    containerColor = PrismBackground,
    modifier = Modifier
      .fillMaxSize()
      .background(PrismBackground)
  ) { innerPadding ->
    Box(
      modifier = Modifier
        .fillMaxSize()
        .padding(innerPadding)
        .testTag("prism_studio_container")
    ) {
      if (!hasFatalCrash) {
        androidx.compose.runtime.key(reloadKey) {
          AndroidView(
            modifier = Modifier
              .fillMaxSize()
              .testTag("prism_web_viewport"),
            factory = { ctx ->
              isPageLoaded = false
              WebView(ctx).apply {
                webViewRef[0] = this
                setBackgroundColor(PrismBackground.toArgb())
                setLayerType(View.LAYER_TYPE_NONE, null)

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                  // Prevent AMS/LMKD from killing the renderer when camera or file dialogs open
                  setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
                }

                settings.apply {
                  javaScriptEnabled = true
                  domStorageEnabled = true
                  allowFileAccess = false
                  allowContentAccess = true
                  mediaPlaybackRequiresUserGesture = false
                  setSupportZoom(false)
                  builtInZoomControls = false
                  displayZoomControls = false
                  useWideViewPort = true
                  loadWithOverviewMode = true
                  cacheMode = WebSettings.LOAD_DEFAULT
                  mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                  setSupportMultipleWindows(false)
                }

                addJavascriptInterface(
                  AndroidBridge(
                    context = ctx,
                    cameraController = cameraController,
                    onStartNativeCamera = { facing ->
                      val hasCam = ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                      if (hasCam) {
                        startCameraWithController(facing)
                      } else {
                        pendingCameraFacing = facing
                        permissionsLauncher.launch(arrayOf(Manifest.permission.CAMERA))
                      }
                    },
                    onStopNativeCamera = {
                      cameraController.stop()
                    }
                  ),
                  "AndroidBridge"
                )

                webChromeClient = object : WebChromeClient() {
                  override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                    consoleMessage?.let {
                      Log.i("PRISM_JS", "[${it.messageLevel()}] ${it.message()} (${it.sourceId()}:${it.lineNumber()})")
                    }
                    return true
                  }

                  override fun onPermissionRequest(request: PermissionRequest?) {
                    val req = request ?: return
                    val act = ctx as? ComponentActivity
                    val handleRequest = Runnable {
                      try {
                        val wantsVideo = req.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
                        val wantsAudio = req.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                        val hasCam = ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                        val hasMic = ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

                        val needed = mutableListOf<String>()
                        if (wantsVideo && !hasCam) needed.add(Manifest.permission.CAMERA)
                        if (wantsAudio && !hasMic) needed.add(Manifest.permission.RECORD_AUDIO)

                        if (needed.isEmpty()) {
                          req.grant(req.resources)
                        } else {
                          pendingPermissionRequest?.deny()
                          pendingPermissionRequest = req
                          permissionsLauncher.launch(needed.toTypedArray())
                        }
                      } catch (e: Exception) {
                        Log.w("MainActivity", "PermissionRequest exception", e)
                        try { req.deny() } catch (_: Exception) {}
                      }
                    }
                    if (act != null) act.runOnUiThread(handleRequest) else handleRequest.run()
                  }

                  override fun onPermissionRequestCanceled(request: PermissionRequest?) {
                    if (pendingPermissionRequest == request) {
                      pendingPermissionRequest = null
                    }
                  }

                  override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                  ): Boolean {
                    if (filePathCallback == null) return false
                    val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                      type = "*/*"
                      putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("video/*", "image/*"))
                    }
                    onOpenFileChooser(filePathCallback, intent)
                    return true
                  }
                }

                webViewClient = object : WebViewClient() {
                  override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                  ): WebResourceResponse? {
                    val uri = request?.url ?: return null
                    if (uri.host != APP_HOST) return null
                    if (uri.path == "/cam-frame.jpg") {
                      val bytes = cameraController.getLatestFrameBytes()
                      return if (bytes != null) {
                        WebResourceResponse(
                          "image/jpeg",
                          null,
                          200,
                          "OK",
                          mapOf("Cache-Control" to "no-store, no-cache"),
                          ByteArrayInputStream(bytes)
                        )
                      } else {
                        WebResourceResponse(
                          "text/plain",
                          "utf-8",
                          404,
                          "Not Ready",
                          mapOf("Cache-Control" to "no-store"),
                          ByteArrayInputStream(ByteArray(0))
                        )
                      }
                    }
                    return loadPrismAsset(ctx, uri.path ?: "/index.html")
                  }

                  override fun onPageFinished(view: WebView?, url: String?) {
                    isPageLoaded = true
                  }

                  override fun doUpdateVisitedHistory(view: WebView?, url: String?, isReload: Boolean) {
                    canGoBack = view?.canGoBack() == true
                  }

                  override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val host = request?.url?.host
                    return host != APP_HOST
                  }

                  override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
                    Log.w("MainActivity", "WebView render process gone (didCrash=${if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) detail?.didCrash() else "unknown"})")
                    isPageLoaded = false
                    try {
                      (view?.parent as? ViewGroup)?.removeView(view)
                      view?.destroy()
                    } catch (e: Exception) {
                      Log.e("MainActivity", "Cleanup exception", e)
                    }
                    if (webViewRef[0] == view) {
                      webViewRef[0] = null
                    }
                    val main = Handler(Looper.getMainLooper())
                    main.post {
                      if (crashCount < 2) {
                        crashCount++
                        reloadKey++
                      } else {
                        hasFatalCrash = true
                      }
                    }
                    return true
                  }
                }

                loadUrl(APP_HOME_URL)
              }
            },
            update = { webView ->
              webViewRef[0] = webView
            },
            onRelease = { webView ->
              isPageLoaded = false
              try {
                webView.stopLoading()
                webView.destroy()
              } catch (e: Exception) {
                Log.w("MainActivity", "WebView onRelease exception", e)
              }
              if (webViewRef[0] == webView) {
                webViewRef[0] = null
              }
            }
          )
        }
      } else {
        // Crash Recovery Screen
        Box(
          modifier = Modifier
            .fillMaxSize()
            .padding(24.dp)
            .testTag("crash_recovery_screen"),
          contentAlignment = Alignment.Center
        ) {
          Card(
            colors = CardDefaults.cardColors(containerColor = PrismSurface),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
              .fillMaxWidth()
              .widthIn(max = 520.dp)
          ) {
            Column(
              modifier = Modifier.padding(24.dp),
              horizontalAlignment = Alignment.CenterHorizontally
            ) {
              Text(
                text = "PRISM · FX Engine Recovery",
                style = MaterialTheme.typography.titleMedium,
                color = Color.White
              )
              Spacer(modifier = Modifier.height(12.dp))
              Text(
                text = "The GPU viewport was reset. Tap below to re-initialize PRISM FX Studio.",
                style = MaterialTheme.typography.bodyMedium,
                color = PrismOnSurfaceDim,
                textAlign = TextAlign.Center
              )
              Spacer(modifier = Modifier.height(20.dp))
              Button(
                onClick = {
                  hasFatalCrash = false
                  crashCount = 0
                  reloadKey++
                },
                colors = ButtonDefaults.buttonColors(containerColor = PrismPrimary),
                modifier = Modifier
                  .heightIn(min = 48.dp)
                  .testTag("btn_restart_studio")
              ) {
                Text("Restart PRISM FX Studio")
              }
            }
          }
        }
      }
    }
  }

  DisposableEffect(lifecycleOwner) {
    val observer = LifecycleEventObserver { _, event ->
      val wv = webViewRef[0]
      when (event) {
        Lifecycle.Event.ON_RESUME -> {
          try {
            wv?.onResume()
            if (isPageLoaded) {
              wv?.evaluateJavascript("if (typeof window.onAppResume === 'function') { window.onAppResume(); }", null)
            }
          } catch (e: Exception) {
            Log.w("MainActivity", "WebView resume exception", e)
          }
        }
        Lifecycle.Event.ON_PAUSE -> {
          cameraController.stop()
          try {
            if (isPageLoaded) {
              wv?.evaluateJavascript("if (typeof window.onAppPause === 'function') { window.onAppPause(); }", null)
            }
            wv?.onPause()
          } catch (e: Exception) {
            Log.w("MainActivity", "WebView pause exception", e)
          }
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose {
      lifecycleOwner.lifecycle.removeObserver(observer)
    }
  }
}

internal fun loadPrismAsset(context: Context, rawPath: String): WebResourceResponse {
  val cleanPath = rawPath.trimStart('/').ifEmpty { "index.html" }
  if (cleanPath.contains("..")) {
    return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
  }
  val assetPath = "prism-fx/$cleanPath"
  return try {
    val stream = context.assets.open(assetPath)
    val mime = when {
      cleanPath.endsWith(".html", ignoreCase = true) -> "text/html"
      cleanPath.endsWith(".css", ignoreCase = true) -> "text/css"
      cleanPath.endsWith(".js", ignoreCase = true) -> "application/javascript"
      cleanPath.endsWith(".json", ignoreCase = true) -> "application/json"
      cleanPath.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
      cleanPath.endsWith(".png", ignoreCase = true) -> "image/png"
      cleanPath.endsWith(".jpg", ignoreCase = true) || cleanPath.endsWith(".jpeg", ignoreCase = true) -> "image/jpeg"
      else -> "application/octet-stream"
    }
    WebResourceResponse(mime, "utf-8", stream)
  } catch (_: Exception) {
    WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
  }
}

/**
 * JavaScript Interface bridge exposed to window.AndroidBridge in web context.
 */
class AndroidBridge(
  private val context: Context,
  private val cameraController: NativeCameraController? = null,
  private val onStartNativeCamera: ((String) -> Unit)? = null,
  private val onStopNativeCamera: (() -> Unit)? = null,
) {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val chunkBuffer = StringBuilder()

  private fun showToastMain(message: String, duration: Int = Toast.LENGTH_SHORT) {
    mainHandler.post {
      Toast.makeText(context.applicationContext, message, duration).show()
    }
  }

  @JavascriptInterface
  fun startNativeCamera(facing: String) {
    mainHandler.post {
      onStartNativeCamera?.invoke(facing)
    }
  }

  @JavascriptInterface
  fun stopNativeCamera() {
    mainHandler.post {
      if (onStopNativeCamera != null) {
        onStopNativeCamera.invoke()
      } else {
        cameraController?.stop()
      }
    }
  }

  @JavascriptInterface
  fun getNativeCameraFrameSeq(): Long {
    return cameraController?.getFrameSequence() ?: 0L
  }

  @JavascriptInterface
  fun showToast(message: String) {
    showToastMain(message, Toast.LENGTH_SHORT)
  }

  @JavascriptInterface
  fun saveMediaChunk(chunk: String, isFirst: Boolean, isLast: Boolean, filename: String, mimeType: String) {
    try {
      if (isFirst) {
        chunkBuffer.setLength(0)
      }
      // Guard against runaway memory allocations on large buffers
      if (chunkBuffer.length + chunk.length > 48 * 1024 * 1024) {
        chunkBuffer.setLength(0)
        showToastMain("Export too large for transfer", Toast.LENGTH_SHORT)
        return
      }
      chunkBuffer.append(chunk)
      if (isLast) {
        val data = chunkBuffer.toString()
        chunkBuffer.setLength(0)
        saveMedia(data, filename, mimeType)
      }
    } catch (e: Exception) {
      Log.e("AndroidBridge", "Error in saveMediaChunk", e)
      chunkBuffer.setLength(0)
    }
  }

  @JavascriptInterface
  fun saveMedia(base64Data: String, filename: String, mimeType: String) {
    try {
      val cleanData = base64Data.substringAfter("base64,")
      val bytes = Base64.decode(cleanData, Base64.DEFAULT)

      val isVideo = mimeType.startsWith("video")
      val collection = if (isVideo) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        } else {
          MediaStore.Video.Media.EXTERNAL_CONTENT_URI
        }
      } else {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        } else {
          MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        }
      }

      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
        put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          put(
            MediaStore.MediaColumns.RELATIVE_PATH,
            if (isVideo) Environment.DIRECTORY_MOVIES + "/PrismFX" else Environment.DIRECTORY_PICTURES + "/PrismFX"
          )
          put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
      }

      val uri = context.contentResolver.insert(collection, values)
      uri?.let { destUri ->
        context.contentResolver.openOutputStream(destUri)?.use { out ->
          out.write(bytes)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          values.clear()
          values.put(MediaStore.MediaColumns.IS_PENDING, 0)
          context.contentResolver.update(destUri, values, null, null)
        }
        showToastMain("Saved to Gallery: $filename", Toast.LENGTH_LONG)
      }
    } catch (e: Exception) {
      Log.e("AndroidBridge", "Error saving media", e)
      showToastMain("Failed to save: ${e.message}", Toast.LENGTH_SHORT)
    }
  }

  @JavascriptInterface
  fun shareMedia(base64Data: String, filename: String, mimeType: String) {
    try {
      val cleanData = base64Data.substringAfter("base64,")
      val bytes = Base64.decode(cleanData, Base64.DEFAULT)

      val cacheFile = File(context.cacheDir, filename)
      FileOutputStream(cacheFile).use { it.write(bytes) }

      val contentUri = FileProvider.getUriForFile(
        context,
        "${context.packageName}.fileprovider",
        cacheFile
      )

      val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = mimeType
        putExtra(Intent.EXTRA_STREAM, contentUri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(shareIntent, "Share with PRISM FX").apply {
        if (context !is Activity) addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      mainHandler.post {
        try {
          context.startActivity(chooser)
        } catch (e: Exception) {
          Log.e("AndroidBridge", "Error starting share activity", e)
          showToastMain("Share failed: ${e.message}", Toast.LENGTH_SHORT)
        }
      }
    } catch (e: Exception) {
      Log.e("AndroidBridge", "Error sharing media", e)
      showToastMain("Share failed: ${e.message}", Toast.LENGTH_SHORT)
    }
  }
}
