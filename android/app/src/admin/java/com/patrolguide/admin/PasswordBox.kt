package com.patrolguide.admin

import com.patrolguide.activation.ActivationCore
import com.patrolguide.activation.ActivationException
import com.patrolguide.activation.ActivationException.Reason
import java.nio.ByteBuffer
import java.security.SecureRandom
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher

/**
 * 앱 비밀번호로 값을 잠그고 푼다. 키 파일 보관함, 발급 대장, 백업 파일이 같은 형식을 쓴다.
 *
 *   "PGBX" | 버전 1 | 소금 16 | 반복 횟수 4 | 난수 12 | 잠근 값
 *
 * 비밀번호에서 키를 만드는 계산은 느리므로 앱을 열 때 한 번만 하고, 그 뒤로는 이 객체를 쓴다.
 * 파일마다 소금이 들어 있어 다른 휴대폰에서도 비밀번호만 알면 열 수 있다.
 * 안드로이드 API에 의존하지 않는다.
 */
class PasswordBox private constructor(
    private val salt: ByteArray,
    private val iterations: Int,
    private val root: ByteArray,
) {
  /**
   * 설치마다 다른 4자리. 백업 파일 이름에 넣어 다른 설치의 백업을 덮어쓰지 않게 한다.
   * 비밀번호를 바꿔도 그대로다.
   */
  val tag: String get() = salt.copyOf(TAG_BYTES).joinToString("") { "%02X".format(it) }

  /** @param purpose 쓰임새 이름. 한 파일을 다른 자리에 넣으면 열리지 않는다. */
  fun seal(purpose: String, plain: ByteArray): ByteArray {
    val head = header(salt, iterations)
    val nonce = ByteArray(NONCE_LENGTH).also { random.nextBytes(it) }
    return head + nonce + ActivationCore.gcm(Cipher.ENCRYPT_MODE, key(purpose), nonce, head, plain)
  }

  /** 비밀번호가 다르거나 내용이 손상됐으면 BAD_PASSWORD. */
  fun open(purpose: String, bytes: ByteArray): ByteArray {
    parse(bytes)
    if (!matches(bytes)) throw ActivationException(Reason.BAD_PASSWORD, "salt")
    val nonce = bytes.copyOfRange(HEAD_LENGTH, HEAD_LENGTH + NONCE_LENGTH)
    val sealed = bytes.copyOfRange(HEAD_LENGTH + NONCE_LENGTH, bytes.size)
    try {
      return ActivationCore.gcm(
          Cipher.DECRYPT_MODE, key(purpose), nonce, bytes.copyOfRange(0, HEAD_LENGTH), sealed)
    } catch (e: AEADBadTagException) {
      throw ActivationException(Reason.BAD_PASSWORD)
    }
  }

  /** 이 설치에서 만든 파일인지. 맞으면 비밀번호를 다시 묻지 않아도 된다. */
  fun matches(bytes: ByteArray): Boolean =
      bytes.size >= HEAD_LENGTH &&
          bytes.copyOfRange(0, HEAD_LENGTH).contentEquals(header(salt, iterations))

  private fun key(purpose: String): ByteArray =
      ActivationCore.hkdf(root, HKDF_SALT, purpose.toByteArray(Charsets.UTF_8), 32)

  companion object {
    private val MAGIC = "PGBX".toByteArray(Charsets.US_ASCII)
    private const val VERSION = 1
    private const val SALT_LENGTH = 16
    private const val NONCE_LENGTH = 12
    private const val TAG_LENGTH = 16
    /** 소금에서 [tag]로 쓰는 앞부분 */
    private const val TAG_BYTES = 2
    private const val HEAD_LENGTH = 4 + 1 + SALT_LENGTH + 4
    private val HKDF_SALT = "patrol-guide.admin.v1".toByteArray(Charsets.UTF_8)
    private val random = SecureRandom()

    /**
     * 새 비밀번호로 만든다.
     *
     * @param sameTagAs 비밀번호를 바꿀 때 예전 것. [tag]를 이어받아 같은 백업 파일을 갱신한다.
     */
    fun create(
        password: CharArray,
        iterations: Int = ActivationCore.ADMIN_KDF_ITERATIONS,
        sameTagAs: PasswordBox? = null,
    ): PasswordBox {
      if (password.isEmpty()) throw ActivationException(Reason.INVALID_INPUT, "password")
      val salt = ByteArray(SALT_LENGTH).also { random.nextBytes(it) }
      sameTagAs?.salt?.copyInto(salt, endIndex = TAG_BYTES)
      return PasswordBox(salt, iterations, ActivationCore.pbkdf2(password, salt, iterations))
    }

    /** 이미 잠근 파일의 소금과 반복 횟수로 만든다. 비밀번호가 맞는지는 [open]에서 드러난다. */
    fun forFile(password: CharArray, bytes: ByteArray): PasswordBox {
      if (password.isEmpty()) throw ActivationException(Reason.BAD_PASSWORD, "empty")
      val (salt, iterations) = parse(bytes)
      return PasswordBox(salt, iterations, ActivationCore.pbkdf2(password, salt, iterations))
    }

    private fun header(salt: ByteArray, iterations: Int): ByteArray =
        MAGIC + byteArrayOf(VERSION.toByte()) + salt + ByteBuffer.allocate(4).putInt(iterations).array()

    private fun parse(bytes: ByteArray): Pair<ByteArray, Int> {
      if (bytes.size < 5 || !bytes.copyOfRange(0, 4).contentEquals(MAGIC)) {
        throw ActivationException(Reason.DAMAGED, "not a sealed file")
      }
      if (bytes[4].toInt() != VERSION) throw ActivationException(Reason.UNSUPPORTED_VERSION)
      if (bytes.size < HEAD_LENGTH + NONCE_LENGTH + TAG_LENGTH) {
        throw ActivationException(Reason.DAMAGED, "length")
      }
      val iterations = ByteBuffer.wrap(bytes, 5 + SALT_LENGTH, 4).int
      if (iterations !in 1..10_000_000) throw ActivationException(Reason.DAMAGED, "iterations")
      return bytes.copyOfRange(5, 5 + SALT_LENGTH) to iterations
    }
  }
}
