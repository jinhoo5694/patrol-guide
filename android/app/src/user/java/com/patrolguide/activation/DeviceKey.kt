package com.patrolguide.activation

import android.content.Context
import android.util.Base64
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey

/**
 * 이 휴대폰의 기기 키. 처음 쓸 때 한 번 만들고 계속 쓴다 (docs/07-activation.md 4-1).
 * 개인키는 Android Keystore의 AES 키로 잠가 앱 내부에 저장한다.
 */
class DeviceKey(context: Context) {
  private val prefs = context.getSharedPreferences("patrol.activation", Context.MODE_PRIVATE)

  /** 기기 공개키, 압축 형식 33바이트. */
  val publicKey: ByteArray
    get() = synchronized(LOCK) {
      prefs.getString(PREF_PUBLIC, null)?.let(::decode) ?: create()
    }

  /** 잠가 둔 개인키를 푼다. 활성화 키를 열 때만 쓴다. */
  fun privateKey(): ECPrivateKey = synchronized(LOCK) {
    val sealed = decode(checkNotNull(prefs.getString(PREF_PRIVATE, null)) { "device key missing" })
    val scalar = KeystoreBox.open(sealed)
    ActivationCore.decodePrivate(scalar).also { scalar.fill(0) }
  }

  private fun create(): ByteArray {
    val pair = ActivationCore.generateKeyPair()
    val public = ActivationCore.encodePublic(pair.public as ECPublicKey)
    val scalar = ActivationCore.encodePrivate(pair.private as ECPrivateKey)
    val sealed = KeystoreBox.seal(scalar)
    scalar.fill(0)
    val saved =
        prefs.edit()
            .putString(PREF_PUBLIC, encode(public))
            .putString(PREF_PRIVATE, encode(sealed))
            .commit()
    check(saved) { "device key not saved" }
    return public
  }

  private fun encode(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)

  private fun decode(text: String) = Base64.decode(text, Base64.NO_WRAP)

  private companion object {
    val LOCK = Any()
    const val PREF_PUBLIC = "device.public"
    const val PREF_PRIVATE = "device.private.sealed"
  }
}
