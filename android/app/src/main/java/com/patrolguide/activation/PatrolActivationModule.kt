package com.patrolguide.activation

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import org.json.JSONObject

/** JS의 PatrolActivation (src/specs/NativePatrolActivation.ts). */
class PatrolActivationModule(private val context: ReactApplicationContext) :
    NativePatrolActivationSpec(context) {

  private val deviceKey by lazy { DeviceKey(context) }

  /** 이 apk가 맡는 분기. 분기 빌드가 만든 공개 정보에서 읽는다. */
  private val quarter: Quarter by lazy {
    val json = context.assets.open("secure/activation.json").bufferedReader().use { it.readText() }
    val text = JSONObject(json).getString("quarter")
    val match = checkNotNull(Regex("(\\d{4})Q([1-4])").matchEntire(text)) { "quarter: $text" }
    Quarter(match.groupValues[1].toInt(), match.groupValues[2].toInt())
  }

  override fun getInfo(promise: Promise) = settle(promise) {
    Arguments.createMap().apply {
      putString("quarter", "${quarter.year}Q${quarter.q}")
      putString("quarterLabel", quarter.label)
      putString("lastDay", quarter.lastDay().toString())
      putString("deviceNumber", ActivationCore.deviceNumber(deviceKey.publicKey))
    }
  }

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

  override fun debugSaveSampleApprovalImage(promise: Promise) = settle(promise) {
    DebugSamples.saveApprovalImage(context, quarter, deviceKey).toMap()
  }

  private fun request(dept: String, name: String) =
      ActivationRequest(quarter, deviceKey.publicKey, dept, name)

  private fun GalleryImage.toMap(): WritableMap =
      Arguments.createMap().apply {
        putString("displayName", displayName)
        putString("uri", uri.toString())
      }

  private fun settle(promise: Promise, block: () -> Any?) {
    try {
      promise.resolve(block())
    } catch (e: ActivationException) {
      promise.reject(e.reason.name, e)
    } catch (e: UnsupportedOperationException) {
      promise.reject("NOT_AVAILABLE", e)
    } catch (e: Exception) {
      promise.reject("FAILED", e)
    }
  }
}
