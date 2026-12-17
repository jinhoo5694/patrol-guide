package com.patrolguide.activation

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** 값을 Android Keystore의 AES 키로 잠그고 푼다. 그 키는 휴대폰 밖으로 나오지 않는다. */
internal object KeystoreBox {
  private const val KEYSTORE = "AndroidKeyStore"
  private const val WRAP_ALIAS = "patrol.device.wrap"
  private const val TRANSFORMATION = "AES/GCM/NoPadding"
  private const val NONCE_LENGTH = 12

  /** 난수 12바이트 + 잠근 값 */
  fun seal(plain: ByteArray): ByteArray {
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.ENCRYPT_MODE, wrapKey())
    return cipher.iv + cipher.doFinal(plain)
  }

  fun open(sealed: ByteArray): ByteArray {
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.DECRYPT_MODE, wrapKey(), GCMParameterSpec(128, sealed, 0, NONCE_LENGTH))
    return cipher.doFinal(sealed, NONCE_LENGTH, sealed.size - NONCE_LENGTH)
  }

  @Synchronized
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
}
