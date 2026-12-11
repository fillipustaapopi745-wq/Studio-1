package com.example

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.util.Size
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import java.io.ByteArrayOutputStream
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

/**
 * Native CameraX controller that captures live frames via ImageAnalysis (RGBA_8888)
 * and exposes the latest JPEG frame for WebGL filtering—completely avoiding Chromium's
 * cr_VideoCapture / VideoCaptureCamera2 errors on Android devices and emulators.
 */
class NativeCameraController(private val context: Context) {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val analysisExecutor: ExecutorService = Executors.newSingleThreadExecutor()

  private var cameraProvider: ProcessCameraProvider? = null
  private val running = AtomicBoolean(false)
  private val frameSeq = AtomicLong(0L)

  @Volatile
  private var latestJpeg: ByteArray? = null

  @Volatile
  private var currentFacing: String = "user"

  @Volatile
  private var lastEncodedMs: Long = 0L

  fun isRunning(): Boolean = running.get()

  fun getFrameSequence(): Long = frameSeq.get()

  fun getLatestFrameBytes(): ByteArray? = latestJpeg

  fun start(
    lifecycleOwner: LifecycleOwner,
    facing: String,
    onReady: () -> Unit,
    onUnavailable: (String) -> Unit,
  ) {
    currentFacing = facing
    mainHandler.post {
      try {
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
          try {
            val provider = future.get()
            cameraProvider = provider
            bindCamera(provider, lifecycleOwner, facing, onReady, onUnavailable)
          } catch (e: Exception) {
            Log.w("NativeCameraController", "CameraProvider unavailable", e)
            running.set(false)
            onUnavailable("Camera unavailable: ${e.message ?: "init failed"}")
          }
        }, ContextCompat.getMainExecutor(context))
      } catch (e: Exception) {
        Log.w("NativeCameraController", "Failed to get CameraProvider", e)
        running.set(false)
        onUnavailable("Camera unavailable")
      }
    }
  }

  private fun bindCamera(
    provider: ProcessCameraProvider,
    lifecycleOwner: LifecycleOwner,
    facing: String,
    onReady: () -> Unit,
    onUnavailable: (String) -> Unit,
  ) {
    try {
      provider.unbindAll()

      val preferred = if (facing == "environment") {
        CameraSelector.DEFAULT_BACK_CAMERA
      } else {
        CameraSelector.DEFAULT_FRONT_CAMERA
      }

      val fallback = if (facing == "environment") {
        CameraSelector.DEFAULT_FRONT_CAMERA
      } else {
        CameraSelector.DEFAULT_BACK_CAMERA
      }

      val selector = when {
        provider.hasCamera(preferred) -> preferred
        provider.hasCamera(fallback) -> fallback
        else -> {
          running.set(false)
          onUnavailable("No physical camera detected")
          return
        }
      }

      val resolutionSelector = ResolutionSelector.Builder()
        .setResolutionStrategy(
          ResolutionStrategy(
            Size(640, 480),
            ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
          )
        )
        .build()

      val analysis = ImageAnalysis.Builder()
        .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
        .setResolutionSelector(resolutionSelector)
        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
        .build()

      val mirrorHorizontally = (selector == CameraSelector.DEFAULT_FRONT_CAMERA)

      analysis.setAnalyzer(analysisExecutor) { imageProxy ->
        processImageProxy(imageProxy, mirrorHorizontally)
      }

      provider.bindToLifecycle(lifecycleOwner, selector, analysis)
      running.set(true)
      onReady()
    } catch (e: Exception) {
      Log.w("NativeCameraController", "bindToLifecycle failed", e)
      running.set(false)
      onUnavailable("Camera bind failed: ${e.message ?: "error"}")
    }
  }

  private fun processImageProxy(imageProxy: ImageProxy, mirrorHorizontally: Boolean) {
    try {
      val now = System.currentTimeMillis()
      // Cap frame encoding to ~24 FPS to avoid CPU/GPU contention
      if (now - lastEncodedMs < 40L) {
        return
      }
      lastEncodedMs = now

      val rawBitmap = imageProxy.toBitmap()
      val rotation = imageProxy.imageInfo.rotationDegrees

      val orientedBitmap = if (rotation != 0 || mirrorHorizontally) {
        val matrix = Matrix().apply {
          if (rotation != 0) postRotate(rotation.toFloat())
          if (mirrorHorizontally) postScale(-1f, 1f)
        }
        Bitmap.createBitmap(rawBitmap, 0, 0, rawBitmap.width, rawBitmap.height, matrix, false)
      } else {
        rawBitmap
      }

      val baos = ByteArrayOutputStream(24 * 1024)
      orientedBitmap.compress(Bitmap.CompressFormat.JPEG, 80, baos)
      latestJpeg = baos.toByteArray()
      frameSeq.incrementAndGet()

      if (orientedBitmap !== rawBitmap) {
        orientedBitmap.recycle()
      }
      rawBitmap.recycle()
    } catch (e: Exception) {
      Log.w("NativeCameraController", "Frame processing error", e)
    } finally {
      imageProxy.close()
    }
  }

  fun stop() {
    running.set(false)
    mainHandler.post {
      try {
        cameraProvider?.unbindAll()
      } catch (e: Exception) {
        Log.w("NativeCameraController", "Error unbinding camera", e)
      }
    }
  }

  fun release() {
    stop()
    try {
      analysisExecutor.shutdownNow()
    } catch (_: Exception) {
    }
  }
}
