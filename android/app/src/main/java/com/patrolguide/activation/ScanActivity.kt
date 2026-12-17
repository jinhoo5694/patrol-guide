package com.patrolguide.activation

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageFormat
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.SurfaceTexture
import android.graphics.Typeface
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.media.Image
import android.media.ImageReader
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import android.util.Size
import android.util.TypedValue
import android.view.Gravity
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.zxing.PlanarYUVLuminanceSource
import com.patrolguide.BuildConfig
import com.patrolguide.R

/**
 * QR을 카메라로 읽는 화면. 일반용 앱은 활성화 키 QR을, 관리자 앱은 사용 신청 QR을 읽는다.
 * 안드로이드 기본 카메라(camera2)와 ZXing core만 쓴다.
 *
 * 카메라 권한은 이 화면이 열릴 때 요청한다. 화면 속 영상은 저장하지 않고,
 * QR을 하나 읽으면 안에 든 바이트만 돌려주고 닫힌다.
 */
class ScanActivity : Activity(), TextureView.SurfaceTextureListener {
  private lateinit var preview: TextureView
  private var thread: HandlerThread? = null
  private var handler: Handler? = null
  private var camera: CameraDevice? = null
  private var session: CameraCaptureSession? = null
  private var reader: ImageReader? = null
  private var opening = false
  private var finished = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (!BuildConfig.DEBUG) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    setContentView(buildViews())
    if (!allowed() && savedInstanceState == null) {
      requestPermissions(arrayOf(Manifest.permission.CAMERA), REQUEST_PERMISSION)
    }
  }

  override fun onRequestPermissionsResult(
      requestCode: Int,
      permissions: Array<out String>,
      grantResults: IntArray,
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode != REQUEST_PERMISSION) return
    if (allowed()) startCamera() else fail(ERROR_DENIED)
  }

  override fun onResume() {
    super.onResume()
    startCamera()
  }

  override fun onPause() {
    stopCamera()
    super.onPause()
  }

  private fun allowed() =
      checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

  // ---------------------------------------------------------------- 결과

  private fun found(bytes: ByteArray) {
    if (finished) return
    finished = true
    setResult(RESULT_OK, Intent().putExtra(EXTRA_BYTES, bytes))
    finish()
  }

  private fun fail(error: String) {
    if (finished) return
    finished = true
    setResult(RESULT_OK, Intent().putExtra(EXTRA_ERROR, error))
    finish()
  }

  // ---------------------------------------------------------------- 카메라

  @SuppressLint("MissingPermission")
  private fun startCamera() {
    val texture = if (preview.isAvailable) preview.surfaceTexture else null
    if (texture == null || !allowed() || opening || camera != null || finished) return
    val manager = getSystemService(CameraManager::class.java)
    try {
      val id =
          manager.cameraIdList.firstOrNull {
            manager.getCameraCharacteristics(it).get(CameraCharacteristics.LENS_FACING) ==
                CameraCharacteristics.LENS_FACING_BACK
          } ?: manager.cameraIdList.firstOrNull()
      if (id == null) {
        fail(ERROR_CAMERA)
        return
      }
      val info = manager.getCameraCharacteristics(id)
      val size = chooseSize(info)
      val worker = HandlerThread("qr-scan").also { it.start() }
      val workerHandler = Handler(worker.looper)
      thread = worker
      handler = workerHandler
      texture.setDefaultBufferSize(size.width, size.height)
      fitPreview(size, info.get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90)
      reader =
          ImageReader.newInstance(size.width, size.height, ImageFormat.YUV_420_888, 2).also {
            it.setOnImageAvailableListener(::onFrame, workerHandler)
          }
      opening = true
      manager.openCamera(
          id,
          object : CameraDevice.StateCallback() {
            override fun onOpened(device: CameraDevice) {
              opening = false
              // 여는 사이에 화면을 떠났으면 바로 닫는다.
              if (reader == null || finished) {
                device.close()
                return
              }
              camera = device
              startPreview(device, Surface(texture), info)
            }

            override fun onDisconnected(device: CameraDevice) {
              opening = false
              device.close()
              fail(ERROR_CAMERA)
            }

            override fun onError(device: CameraDevice, error: Int) {
              Log.w(TAG, "camera error $error")
              opening = false
              device.close()
              fail(ERROR_CAMERA)
            }
          },
          Handler(mainLooper),
      )
    } catch (e: Exception) {
      Log.w(TAG, "camera failed", e)
      opening = false
      fail(ERROR_CAMERA)
    }
  }

  @Suppress("DEPRECATION") // 대체 API(SessionConfiguration)도 동작은 같다.
  private fun startPreview(device: CameraDevice, screen: Surface, info: CameraCharacteristics) {
    val frames = reader?.surface ?: return
    try {
      device.createCaptureSession(
          listOf(screen, frames),
          object : CameraCaptureSession.StateCallback() {
            override fun onConfigured(configured: CameraCaptureSession) {
              if (camera !== device) return
              session = configured
              val request =
                  device.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
                    addTarget(screen)
                    addTarget(frames)
                    val focus =
                        info.get(CameraCharacteristics.CONTROL_AF_AVAILABLE_MODES) ?: IntArray(0)
                    if (CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE in focus) {
                      set(
                          CaptureRequest.CONTROL_AF_MODE,
                          CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE,
                      )
                    }
                  }
              try {
                configured.setRepeatingRequest(request.build(), null, handler)
              } catch (e: Exception) {
                Log.w(TAG, "preview failed", e)
                fail(ERROR_CAMERA)
              }
            }

            override fun onConfigureFailed(failed: CameraCaptureSession) = fail(ERROR_CAMERA)
          },
          Handler(mainLooper),
      )
    } catch (e: Exception) {
      Log.w(TAG, "session failed", e)
      fail(ERROR_CAMERA)
    }
  }

  private fun stopCamera() {
    session?.close()
    session = null
    camera?.close()
    camera = null
    reader?.close()
    reader = null
    thread?.quitSafely()
    thread = null
    handler = null
  }

  /** 화면 속 한 장면에서 QR을 찾는다. 밝기 값만 쓴다. */
  private fun onFrame(source: ImageReader) {
    val bytes =
        try {
          source.acquireLatestImage()?.use(::decode)
        } catch (e: IllegalStateException) {
          null // 닫히는 중
        } ?: return
    runOnUiThread { found(bytes) }
  }

  private fun decode(image: Image): ByteArray? {
    val plane = image.planes[0]
    val stride = plane.rowStride
    val buffer = plane.buffer
    // 마지막 줄은 stride보다 짧게 올 수 있다.
    val data = ByteArray(stride * image.height)
    buffer.get(data, 0, minOf(buffer.remaining(), data.size))
    val luminance =
        PlanarYUVLuminanceSource(
            data, stride, image.height, 0, 0, image.width, image.height, false)
    return QrReader.read(luminance, thorough = false)
  }

  private fun chooseSize(info: CameraCharacteristics): Size {
    val map = info.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)
    val sizes = map?.getOutputSizes(ImageFormat.YUV_420_888).orEmpty()
    // 모니터에 작게 뜬 QR도 읽히게 1280x720에 가장 가까운 크기를 고른다.
    return sizes.minByOrNull { kotlin.math.abs(it.width * it.height - 1280 * 720) }
        ?: Size(640, 480)
  }

  /** 화면 비율에 맞춰 늘어난 영상을 원래 비율로 되돌리고 화면을 채운다. */
  private fun fitPreview(size: Size, sensorOrientation: Int) {
    val viewWidth = preview.width.toFloat()
    val viewHeight = preview.height.toFloat()
    val sideways = sensorOrientation % 180 != 0
    val width = (if (sideways) size.height else size.width).toFloat()
    val height = (if (sideways) size.width else size.height).toFloat()
    val scale = maxOf(viewWidth / width, viewHeight / height)
    preview.setTransform(
        Matrix().apply {
          setScale(
              width * scale / viewWidth,
              height * scale / viewHeight,
              viewWidth / 2,
              viewHeight / 2,
          )
        })
  }

  override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) =
      startCamera()

  override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {}

  override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean = true

  override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}

  // ---------------------------------------------------------------- 화면

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

  private fun buildViews(): View {
    val root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
    preview = TextureView(this).also { it.surfaceTextureListener = this }
    root.addView(preview, FrameLayout.LayoutParams(MATCH, MATCH))
    root.addView(ScanFrame(this), FrameLayout.LayoutParams(MATCH, MATCH))

    val bar = FrameLayout(this)
    bar.addView(
        label(R.string.scan_title, "Bold", 17f),
        FrameLayout.LayoutParams(WRAP, WRAP, Gravity.CENTER),
    )
    bar.addView(
        label(R.string.scan_close, "Medium", 17f).apply {
          gravity = Gravity.CENTER
          setPadding(dp(16), 0, dp(16), 0)
          minHeight = dp(48)
          isClickable = true
          isFocusable = true
          setOnClickListener { finish() }
        },
        FrameLayout.LayoutParams(WRAP, WRAP, Gravity.END or Gravity.CENTER_VERTICAL),
    )
    root.addView(bar, FrameLayout.LayoutParams(MATCH, dp(56), Gravity.TOP))

    val guide =
        label(R.string.scan_guide, "Regular", 17f).apply {
          gravity = Gravity.CENTER
          setPadding(dp(24), 0, dp(24), dp(48))
        }
    root.addView(guide, FrameLayout.LayoutParams(MATCH, WRAP, Gravity.BOTTOM))

    ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
      val bars =
          insets.getInsets(
              WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      (bar.layoutParams as FrameLayout.LayoutParams).topMargin = bars.top
      (guide.layoutParams as FrameLayout.LayoutParams).bottomMargin = bars.bottom
      root.requestLayout()
      insets
    }
    return root
  }

  private fun label(text: Int, weight: String, sizeSp: Float) =
      TextView(this).apply {
        setText(text)
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp)
        typeface = Typeface.createFromAsset(assets, "fonts/PretendardGOV-$weight.otf")
      }

  /** 가운데 네모 밖을 어둡게 하고 흰 테두리를 그린다. */
  private class ScanFrame(activity: Activity) : View(activity) {
    private val line = resources.displayMetrics.density * 2
    private val dim = Paint().apply { color = Color.argb(140, 0, 0, 0) }
    private val border =
        Paint().apply {
          color = Color.WHITE
          style = Paint.Style.STROKE
          strokeWidth = line
        }

    override fun onDraw(canvas: Canvas) {
      val w = width.toFloat()
      val h = height.toFloat()
      val side = minOf(w, h) * 0.72f
      val left = (w - side) / 2
      val top = (h - side) / 2
      canvas.drawRect(0f, 0f, w, top, dim)
      canvas.drawRect(0f, top + side, w, h, dim)
      canvas.drawRect(0f, top, left, top + side, dim)
      canvas.drawRect(left + side, top, w, top + side, dim)
      canvas.drawRect(left, top, left + side, top + side, border)
    }
  }

  companion object {
    const val EXTRA_BYTES = "bytes"
    const val EXTRA_ERROR = "error"
    const val ERROR_DENIED = "CAMERA_DENIED"
    const val ERROR_CAMERA = "CAMERA_FAILED"

    private const val TAG = "PatrolScan"
    private const val REQUEST_PERMISSION = 1
    private const val MATCH = FrameLayout.LayoutParams.MATCH_PARENT
    private const val WRAP = FrameLayout.LayoutParams.WRAP_CONTENT
  }
}
