package com.example

import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class MainActivityLaunchTest {

  @get:Rule
  val composeTestRule = createAndroidComposeRule<MainActivity>()

  @Test
  fun testMainActivityLaunchesCleanly() {
    composeTestRule.waitForIdle()
    composeTestRule.onNodeWithTag("prism_studio_container").assertIsDisplayed()
    composeTestRule.onNodeWithTag("prism_web_viewport").assertIsDisplayed()
  }

  @Test
  fun testAssetsAndAssetLoaderWorkProperly() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val assetManager = context.assets

    val files = assetManager.list("prism-fx")?.toList() ?: emptyList()
    assertTrue("index.html must exist in prism-fx assets", files.contains("index.html"))

    val jsFiles = assetManager.list("prism-fx/js")?.toList() ?: emptyList()
    assertTrue("bundle.js must exist in prism-fx/js assets", jsFiles.contains("bundle.js"))

    val cssText = assetManager.open("prism-fx/css/styles.css").bufferedReader().use { it.readText() }
    assertFalse("CSS must not use backdrop-filter over WebGL", cssText.contains("backdrop-filter"))

    val bundleText = assetManager.open("prism-fx/js/bundle.js").bufferedReader().use { it.readText() }
    assertTrue("bundle.js must support template fxId", bundleText.contains("tpl.fxId"))
    assertTrue("bundle.js must expose onAppPause lifecycle hook", bundleText.contains("onAppPause"))
    assertFalse("bundle.js must NOT invoke Chromium getUserMedia (cr_VideoCapture)", bundleText.contains("getUserMedia"))
    assertTrue("bundle.js must invoke native CameraX bridge", bundleText.contains("startNativeCamera"))
    assertTrue("bundle.js must fetch frames from /cam-frame.jpg", bundleText.contains("/cam-frame.jpg"))

    val htmlResp = loadPrismAsset(context, "/index.html")
    assertEquals("text/html", htmlResp.mimeType)
    assertNotNull(htmlResp.data)

    val jsResp = loadPrismAsset(context, "/js/bundle.js")
    assertEquals("application/javascript", jsResp.mimeType)

    val blockedResp = loadPrismAsset(context, "/../AndroidManifest.xml")
    assertEquals(403, blockedResp.statusCode)
  }

  @Test
  fun testAndroidBridgeExecutionFromBackgroundThread() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val controller = NativeCameraController(context)
    var startedFacing: String? = null
    var stopped = false
    val bridge = AndroidBridge(
      context = context,
      cameraController = controller,
      onStartNativeCamera = { facing -> startedFacing = facing },
      onStopNativeCamera = { stopped = true }
    )
    val latch = CountDownLatch(1)
    var workerError: Throwable? = null

    Thread {
      try {
        bridge.showToast("Test Toast from JavaBridge")
        bridge.startNativeCamera("user")
        assertEquals(0L, bridge.getNativeCameraFrameSeq())
        bridge.stopNativeCamera()
        bridge.saveMediaChunk("AQID", isFirst = true, isLast = false, filename = "test.webm", mimeType = "video/webm")
        bridge.saveMediaChunk("BAUG", isFirst = false, isLast = true, filename = "test.webm", mimeType = "video/webm")
      } catch (t: Throwable) {
        workerError = t
      } finally {
        latch.countDown()
      }
    }.start()

    assertTrue("Worker thread timed out", latch.await(5, TimeUnit.SECONDS))
    composeTestRule.waitForIdle()
    assertEquals(null, workerError)
    assertEquals("user", startedFacing)
    assertTrue(stopped)
    assertFalse(controller.isRunning())
    controller.release()
  }
}
