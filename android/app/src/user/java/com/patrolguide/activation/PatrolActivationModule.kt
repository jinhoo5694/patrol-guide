package com.patrolguide.activation

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap

/** JS의 PatrolActivation (src/specs/NativePatrolActivation.ts). */
class PatrolActivationModule(private val context: ReactApplicationContext) :
    NativePatrolActivationSpec(context), ActivityEventListener {

  private val activation by lazy { Activation(context) }

  /** 사진 선택이나 카메라 화면의 결과를 기다리는 호출 */
  private var waiting: Promise? = null

  init {
    context.addActivityEventListener(this)
  }

  override fun invalidate() {
    context.removeActivityEventListener(this)
    super.invalidate()
  }

  override fun getInfo(promise: Promise) = settle(promise) {
    val quarter = activation.quarter
    Arguments.createMap().apply {
      putString("quarter", "${quarter.year}Q${quarter.q}")
      putString("quarterLabel", quarter.label)
      putString("lastDay", quarter.lastDay().toString())
      putString("deviceNumber", ActivationCore.deviceNumber(activation.deviceKey.publicKey))
    }
  }

  override fun getStatus(promise: Promise) = settle(promise) {
    val status = activation.status()
    Arguments.createMap().apply {
      putString("state", status.state.name)
      putDouble("daysLeft", status.daysLeft.toDouble())
    }
  }

  // ---------------------------------------------------------------- 사용 신청

  override fun saveRequestImage(dept: String, name: String, promise: Promise) = settle(promise) {
    ActivationImages.saveRequest(context, request(dept, name)).toMap()
  }

  override fun getRequestText(dept: String, name: String, promise: Promise) = settle(promise) {
    ActivationCore.toText(ActivationCore.encodeRequest(request(dept, name)))
  }

  override fun copyText(text: String, promise: Promise) = settle(promise) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText(null, text))
    null
  }

  // ---------------------------------------------------------------- 활성화

  override fun activateFromGallery(promise: Promise) {
    // 안드로이드 13부터는 시스템 사진 선택기. 둘 다 저장소 권한이 필요 없다.
    val intent =
        if (Build.VERSION.SDK_INT >= 33) Intent(MediaStore.ACTION_PICK_IMAGES)
        else Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
    launch(intent.setType("image/*"), REQUEST_PHOTO, promise)
  }

  override fun activateFromCamera(promise: Promise) =
      launch(Intent(context, ScanActivity::class.java), REQUEST_SCAN, promise)

  override fun activateWithCode(code: String, promise: Promise) = settle(promise) {
    activation.activate(ActivationCore.fromText(code))
    null
  }

  private fun launch(intent: Intent, requestCode: Int, promise: Promise) {
    val activity = context.currentActivity
    if (activity == null) {
      promise.reject("FAILED", "no activity")
      return
    }
    activity.runOnUiThread {
      // 앞선 호출이 결과를 받지 못하고 남아 있으면 취소로 끝낸다.
      waiting?.resolve(false)
      waiting = promise
      try {
        activity.startActivityForResult(intent, requestCode)
      } catch (e: ActivityNotFoundException) {
        waiting = null
        promise.reject("FAILED", e)
      }
    }
  }

  override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?,
  ) {
    if (requestCode != REQUEST_PHOTO && requestCode != REQUEST_SCAN) return
    val promise = waiting ?: return
    waiting = null
    if (resultCode != Activity.RESULT_OK || data == null) {
      promise.resolve(false)
      return
    }
    context.runOnNativeModulesQueueThread {
      settle(promise) {
        val approval =
            if (requestCode == REQUEST_PHOTO) {
              val uri = data.data ?: throw CodedException("FAILED")
              PhotoQr.read(context, uri) ?: throw CodedException("NO_QR")
            } else {
              data.getStringExtra(ScanActivity.EXTRA_ERROR)?.let { throw CodedException(it) }
              data.getByteArrayExtra(ScanActivity.EXTRA_BYTES) ?: throw CodedException("FAILED")
            }
        activation.activate(approval)
        true
      }
    }
  }

  override fun onNewIntent(intent: Intent) {}

  // ---------------------------------------------------------------- 콘텐츠

  override fun readText(name: String, promise: Promise) = settle(promise) {
    String(activation.read(name), Charsets.UTF_8)
  }

  override fun readImage(name: String, promise: Promise) = settle(promise) {
    val bytes = activation.read(name)
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, size)
    val type = size.outMimeType ?: throw CodedException("FAILED")
    Arguments.createMap().apply {
      // 주소 안에 그림을 담아 넘긴다. 파일로 쓰지 않으므로 저장소에 남지 않는다.
      putString("uri", "data:$type;base64,${Base64.encodeToString(bytes, Base64.NO_WRAP)}")
      putDouble("width", size.outWidth.toDouble())
      putDouble("height", size.outHeight.toDouble())
    }
  }

  // ---------------------------------------------------------------- 공통

  private fun request(dept: String, name: String) =
      ActivationRequest(activation.quarter, activation.deviceKey.publicKey, dept, name)

  private fun GalleryImage.toMap(): WritableMap =
      Arguments.createMap().apply {
        putString("displayName", displayName)
        putString("uri", uri.toString())
      }

  /** JS에 넘길 오류 코드만 있는 실패 */
  private class CodedException(val code: String) : Exception(code)

  private fun settle(promise: Promise, block: () -> Any?) {
    try {
      promise.resolve(block())
    } catch (e: ActivationException) {
      promise.reject(e.reason.name, e)
    } catch (e: LockedException) {
      promise.reject(e.state.name, e)
    } catch (e: CodedException) {
      promise.reject(e.code, e)
    } catch (e: Exception) {
      promise.reject("FAILED", e)
    }
  }

  private companion object {
    const val REQUEST_PHOTO = 7301
    const val REQUEST_SCAN = 7302
  }
}
