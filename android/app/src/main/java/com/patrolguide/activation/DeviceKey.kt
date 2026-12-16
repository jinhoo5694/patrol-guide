package com.patrolguide.activation

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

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

  /** 잠가 둔 개인키를 푼다. 승인을 열 때만 쓴다. */
  fun privateKey(): ECPrivateKey = synchronized(LOCK) {
    val sealed = decode(checkNotNull(prefs.getString(PREF_PRIVATE, null)) { "device key missing" })
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.DECRYPT_MODE, wrapKey(), GCMParameterSpec(128, sealed, 0, NONCE_LENGTH))
    val scalar = cipher.doFinal(sealed, NONCE_LENGTH, sealed.size - NONCE_LENGTH)
    ActivationCore.decodePrivate(scalar).also { scalar.fill(0) }
  }

  private fun create(): ByteArray {
    val pair = ActivationCore.generateKeyPair()
    val public = ActivationCore.encodePublic(pair.public as ECPublicKey)
    val scalar = ActivationCore.encodePrivate(pair.private as ECPrivateKey)
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.ENCRYPT_MODE, wrapKey())
    val sealed = cipher.iv + cipher.doFinal(scalar)
    scalar.fill(0)
    val saved =
        prefs.edit()
            .putString(PREF_PUBLIC, encode(public))
            .putString(PREF_PRIVATE, encode(sealed))
            .commit()
    check(saved) { "device key not saved" }
    return public
  }

  private fun wrapKey(): SecretKey {
    val store = KeyStore.getInstance(KEYSTORE).apply { load(null) }
    (store.getKey(WRAP_ALIAS, null) as SecretKey?)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
    generator.init(
        KeyGenParameterSpec.Builder(
                WRAP_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
    )
    return generator.generateKey()
  }

  private fun encode(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)

  private fun decode(text: String) = Base64.decode(text, Base64.NO_WRAP)

  private companion object {
    val LOCK = Any()
    const val KEYSTORE = "AndroidKeyStore"
    const val WRAP_ALIAS = "patrol.device.wrap"
    const val TRANSFORMATION = "AES/GCM/NoPadding"
    const val NONCE_LENGTH = 12
    const val PREF_PUBLIC = "device.public"
    const val PREF_PRIVATE = "device.private.sealed"
  }
}
