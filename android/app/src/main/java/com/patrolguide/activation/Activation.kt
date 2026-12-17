package com.patrolguide.activation

import android.content.Context
import android.util.Base64
import android.util.Log
import java.security.GeneralSecurityException
import org.json.JSONObject

/**
 * 이 휴대폰의 활성화 상태와 콘텐츠. 설계는 docs/07-activation.md 4-3 ~ 4-5.
 *
 * 콘텐츠 열쇠는 Android Keystore 키로 잠가 보관하고, 콘텐츠는 메모리에서만 푼다.
 * 콘텐츠를 읽을 때마다 만료와 시계를 다시 확인한다.
 */
class Activation(private val context: Context) {
  class Status(val state: UsageState, val daysLeft: Int)

  val deviceKey = DeviceKey(context)

  private val prefs = context.getSharedPreferences("patrol.activation", Context.MODE_PRIVATE)
  private var pack: ContentPack? = null

  private val release: JSONObject by lazy {
    JSONObject(context.assets.open("secure/activation.json").bufferedReader().use { it.readText() })
  }

  /** 이 apk가 맡는 분기. 분기 빌드가 만든 공개 정보에서 읽는다. */
  val quarter: Quarter by lazy {
    val text = release.getString("quarter")
    val match = checkNotNull(Regex("(\\d{4})Q([1-4])").matchEntire(text)) { "quarter: $text" }
    Quarter(match.groupValues[1].toInt(), match.groupValues[2].toInt())
  }

  private val adminPublic: ByteArray by lazy {
    release.getString("adminPublic").chunked(2).map { it.toInt(16).toByte() }.toByteArray()
  }

  /** 지금 상태를 판정한다. 본 시각을 기록하고, 만료됐으면 보관한 콘텐츠 열쇠를 지운다. */
  @Synchronized
  fun status(): Status {
    val now = AppClock.now(context)
    val lastSeen = prefs.getLong(PREF_LAST_SEEN, 0)
    val activated =
        prefs.getString(PREF_CONTENT_QUARTER, null) == quarter.label &&
            prefs.contains(PREF_CONTENT_KEY)
    val state = UsagePolicy.evaluate(quarter, activated, now, lastSeen)
    val edit = prefs.edit()
    if (now > lastSeen) edit.putLong(PREF_LAST_SEEN, now)
    if (state == UsageState.EXPIRED) edit.remove(PREF_CONTENT_KEY).remove(PREF_CONTENT_QUARTER)
    edit.apply()
    if (state != UsageState.ACTIVE) pack = null
    return Status(state, UsagePolicy.daysLeft(quarter, now))
  }

  /** 활성화 키를 검증하고 콘텐츠 열쇠를 보관한다. 실패하면 이유를 담은 ActivationException. */
  @Synchronized
  fun activate(approval: ByteArray) {
    val state = status().state
    if (state == UsageState.EXPIRED || state == UsageState.CLOCK_BACK) throw LockedException(state)
    val contentKey =
        ActivationCore.openApproval(
            deviceKey.privateKey(), deviceKey.publicKey, adminPublic, quarter, approval)
    // 이 열쇠로 실제로 열리는지 확인한 뒤에만 보관한다.
    val opened = openPack(contentKey)
    val saved =
        prefs.edit()
            .putString(
                PREF_CONTENT_KEY,
                Base64.encodeToString(KeystoreBox.seal(contentKey), Base64.NO_WRAP),
            )
            .putString(PREF_CONTENT_QUARTER, quarter.label)
            .commit()
    check(saved) { "content key not saved" }
    pack = opened
  }

  /** 콘텐츠 파일 하나를 메모리에서 푼다. 활성화 상태가 아니면 LockedException. */
  @Synchronized
  fun read(name: String): ByteArray {
    val state = status().state
    if (state != UsageState.ACTIVE) throw LockedException(state)
    val opened = pack ?: openStored().also { pack = it }
    return opened.read(name)
  }

  private fun openStored(): ContentPack {
    val stored = Base64.decode(prefs.getString(PREF_CONTENT_KEY, null), Base64.NO_WRAP)
    try {
      return openPack(KeystoreBox.open(stored))
    } catch (e: GeneralSecurityException) {
      Log.w(TAG, "stored content key is unusable", e)
    } catch (e: ActivationException) {
      // 같은 분기를 새 키로 다시 빌드한 apk를 덮어 설치한 경우
      Log.w(TAG, "stored content key does not open this pack", e)
    }
    prefs.edit().remove(PREF_CONTENT_KEY).remove(PREF_CONTENT_QUARTER).commit()
    throw LockedException(UsageState.NOT_ACTIVATED)
  }

  private fun openPack(contentKey: ByteArray): ContentPack =
      ContentPack.open(
          context.assets.open("secure/content.pack").use { it.readBytes() },
          contentKey,
          quarter,
      )

  private companion object {
    const val TAG = "PatrolActivation"
    const val PREF_LAST_SEEN = "clock.lastSeen"
    const val PREF_CONTENT_KEY = "content.key.sealed"
    const val PREF_CONTENT_QUARTER = "content.quarter"
  }
}

/** 잠겨 있어 할 수 없는 동작. */
class LockedException(val state: UsageState) : Exception(state.name)
