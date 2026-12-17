package com.patrolguide.activation

import com.patrolguide.activation.ActivationException.Reason
import java.nio.ByteBuffer
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * 암호화된 콘텐츠 묶음(PGCP)을 읽는다. 묶음은 분기 빌드 스크립트(scripts/quarter/lib.ts)가 만든다.
 *
 *   "PGCP" | 버전 1 | 분기 2 | 목차 난수 12 | 목차 길이 4 | 잠근 목차 | 잠근 파일들...
 *
 * 파일마다 따로 잠겨 있어 필요한 것만 푼다. 푼 내용은 메모리에만 두고 저장소에 쓰지 않는다.
 * 안드로이드 API에 의존하지 않는 순수 JVM 코드다.
 */
class ContentPack
private constructor(
    val quarter: Quarter,
    private val pack: ByteArray,
    private val dataStart: Int,
    private val contentKey: ByteArray,
    private val entries: Map<String, Entry>,
) {
  private class Entry(val offset: Int, val length: Int, val nonce: ByteArray)

  /** 묶음 안의 파일 이름들. 예: "content.json", "assets/forms/warning/stalking.png" */
  val names: List<String> get() = entries.keys.sorted()

  fun contains(name: String): Boolean = entries.containsKey(name)

  /** 파일 하나를 풀어 돌려준다. 없는 이름이면 INVALID_INPUT, 손상됐으면 AUTH_FAILED. */
  fun read(name: String): ByteArray {
    val e = entries[name] ?: throw ActivationException(Reason.INVALID_INPUT, "no such file: $name")
    try {
      return gcmOpen(contentKey, e.nonce, fileAad(pack, name), pack, dataStart + e.offset, e.length)
    } catch (ex: AEADBadTagException) {
      throw ActivationException(Reason.AUTH_FAILED, name)
    }
  }

  companion object {
    private val MAGIC = "PGCP".toByteArray(Charsets.US_ASCII)
    private const val HEAD_LENGTH = 7
    private const val NONCE_LENGTH = 12
    private const val TAG_LENGTH = 16

    /** 열쇠 없이 묶음이 맡는 분기만 읽는다. */
    fun peekQuarter(pack: ByteArray): Quarter {
      checkHead(pack)
      return Quarter.fromBytes(pack[5], pack[6])
    }

    /**
     * 묶음을 연다. 목차만 풀고 파일은 [read] 때 푼다.
     *
     * @param expectedQuarter 주면 묶음의 분기와 비교한다. 다르면 WRONG_QUARTER.
     * 열쇠가 틀리면 AUTH_FAILED.
     */
    fun open(pack: ByteArray, contentKey: ByteArray, expectedQuarter: Quarter? = null): ContentPack {
      if (contentKey.size != ActivationCore.CONTENT_KEY_LENGTH) {
        throw ActivationException(Reason.INVALID_INPUT, "content key")
      }
      val quarter = peekQuarter(pack)
      if (expectedQuarter != null && quarter != expectedQuarter) {
        throw ActivationException(Reason.WRONG_QUARTER, quarter.label)
      }
      val buf = ByteBuffer.wrap(pack)
      buf.position(HEAD_LENGTH)
      val indexNonce = ByteArray(NONCE_LENGTH).also { buf.get(it) }
      val indexLength = buf.int
      val indexStart = buf.position()
      if (indexLength < TAG_LENGTH || indexLength > pack.size - indexStart) {
        throw ActivationException(Reason.DAMAGED, "index length")
      }
      val dataStart = indexStart + indexLength
      val index =
          try {
            gcmOpen(contentKey, indexNonce, indexAad(pack), pack, indexStart, indexLength)
          } catch (e: AEADBadTagException) {
            throw ActivationException(Reason.AUTH_FAILED, "index")
          }
      val entries = LinkedHashMap<String, Entry>()
      try {
        val ib = ByteBuffer.wrap(index)
        val count = ib.int
        if (count < 0) throw ActivationException(Reason.DAMAGED, "index")
        repeat(count) {
          val nameLength = ib.short.toInt() and 0xffff
          val nameBytes = ByteArray(nameLength).also { ib.get(it) }
          val offset = ib.int
          val length = ib.int
          val nonce = ByteArray(NONCE_LENGTH).also { ib.get(it) }
          if (offset < 0 || length < TAG_LENGTH || offset.toLong() + length > pack.size - dataStart) {
            throw ActivationException(Reason.DAMAGED, "index entry")
          }
          entries[String(nameBytes, Charsets.UTF_8)] = Entry(offset, length, nonce)
        }
      } catch (e: java.nio.BufferUnderflowException) {
        throw ActivationException(Reason.DAMAGED, "index")
      }
      return ContentPack(quarter, pack, dataStart, contentKey, entries)
    }

    private fun checkHead(pack: ByteArray) {
      if (pack.size < HEAD_LENGTH + NONCE_LENGTH + 4 ||
          !pack.copyOfRange(0, MAGIC.size).contentEquals(MAGIC)) {
        throw ActivationException(Reason.DAMAGED, "not a content pack")
      }
      if ((pack[4].toInt() and 0xff) != ActivationCore.FORMAT_VERSION) {
        throw ActivationException(Reason.UNSUPPORTED_VERSION)
      }
    }

    private fun indexAad(pack: ByteArray): ByteArray =
        pack.copyOfRange(0, HEAD_LENGTH) + "index".toByteArray(Charsets.UTF_8)

    private fun fileAad(pack: ByteArray, name: String): ByteArray =
        pack.copyOfRange(0, HEAD_LENGTH) + ("file:$name").toByteArray(Charsets.UTF_8)

    private fun gcmOpen(
        key: ByteArray,
        nonce: ByteArray,
        aad: ByteArray,
        input: ByteArray,
        offset: Int,
        length: Int,
    ): ByteArray {
      val c = Cipher.getInstance("AES/GCM/NoPadding")
      c.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(TAG_LENGTH * 8, nonce))
      c.updateAAD(aad)
      return c.doFinal(input, offset, length)
    }
  }
}
