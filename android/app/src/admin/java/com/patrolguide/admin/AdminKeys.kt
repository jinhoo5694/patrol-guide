package com.patrolguide.admin

import com.patrolguide.activation.ActivationCore
import com.patrolguide.activation.ActivationException
import com.patrolguide.activation.ActivationException.Reason
import com.patrolguide.activation.AdminKey
import com.patrolguide.activation.Quarter

/** 키 파일에서 꺼낸 분기 키들을 앱 안에 보관할 때의 형식. 분기마다 99바이트. */
object AdminKeys {
  private const val PRIVATE_LENGTH = 32
  private const val RECORD =
      2 + PRIVATE_LENGTH + ActivationCore.PUBLIC_KEY_LENGTH + ActivationCore.CONTENT_KEY_LENGTH

  fun toBytes(keys: List<AdminKey>): ByteArray =
      keys.fold(ByteArray(0)) { all, k ->
        all +
            byteArrayOf((k.quarter.year - 2000).toByte(), k.quarter.q.toByte()) +
            k.adminPrivate +
            k.adminPublic +
            k.contentKey
      }

  fun fromBytes(bytes: ByteArray): List<AdminKey> {
    if (bytes.size % RECORD != 0) throw ActivationException(Reason.DAMAGED, "admin keys")
    return List(bytes.size / RECORD) { i ->
      val b = bytes.copyOfRange(i * RECORD, (i + 1) * RECORD)
      val publicAt = 2 + PRIVATE_LENGTH
      val contentAt = publicAt + ActivationCore.PUBLIC_KEY_LENGTH
      AdminKey(
          Quarter(2000 + (b[0].toInt() and 0xff), b[1].toInt()),
          b.copyOfRange(2, publicAt),
          b.copyOfRange(publicAt, contentAt),
          b.copyOfRange(contentAt, RECORD),
      )
    }
  }
}
