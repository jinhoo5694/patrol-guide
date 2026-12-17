package com.patrolguide.admin

import com.patrolguide.activation.ActivationCore
import com.patrolguide.activation.ActivationException
import com.patrolguide.activation.ActivationException.Reason
import com.patrolguide.activation.Quarter
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException

/** 발급 대장의 한 줄. 활성화 키 값은 담지 않는다 (docs/07-activation.md 6장). */
data class LedgerEntry(
    /** 줄마다 다른 값. 백업을 합칠 때 같은 줄인지 가린다. */
    val id: String,
    val issuedAt: Long,
    /** 소속이나 이름을 고친 시각. 백업을 합칠 때 나중 것을 남긴다. */
    val updatedAt: Long,
    val quarter: Quarter,
    val dept: String,
    val name: String,
    /** 기기 공개키 33바이트의 16진수 */
    val devicePublic: String,
    val status: Status,
) {
  enum class Status {
    ISSUED,
    /** 재발급 대상에서 뺌 (전출 등) */
    EXCLUDED,
  }

  val deviceNumber: String get() = ActivationCore.deviceNumber(devicePublic.hexToBytes())
}

/** 화면과 내보내기에 쓰는 한 줄. 번호와 재발급 표시는 저장하지 않고 그때 매긴다. */
class LedgerRow(
    val number: Int,
    val entry: LedgerEntry,
    /** 같은 분기에 같은 기기로 이미 발급한 적이 있음 */
    val reissued: Boolean,
)

/** 발급 대장. 안드로이드 API에 의존하지 않는다. */
class Ledger(entries: List<LedgerEntry> = emptyList()) {
  /** 오래된 것부터 */
  val entries: List<LedgerEntry> = entries.sortedWith(compareBy({ it.issuedAt }, { it.id }))

  fun add(entry: LedgerEntry) = Ledger(entries + entry)

  fun replace(entry: LedgerEntry) = Ledger(entries.map { if (it.id == entry.id) entry else it })

  fun rows(): List<LedgerRow> {
    val seen = HashSet<Pair<Quarter, String>>()
    return entries.mapIndexed { i, e ->
      val issued = e.status == LedgerEntry.Status.ISSUED
      LedgerRow(i + 1, e, issued && !seen.add(e.quarter to e.devicePublic))
    }
  }

  /** 이 기기에 마지막으로 발급한 기록 */
  fun lastIssued(devicePublic: String): LedgerEntry? =
      entries.lastOrNull {
        it.devicePublic == devicePublic && it.status == LedgerEntry.Status.ISSUED
      }

  /**
   * 재발급 대상: 바로 앞 분기에 발급했고, 이번 분기에는 발급도 제외도 하지 않은 기기.
   * 기기마다 마지막 기록 하나씩, 소속과 이름 순서.
   */
  fun reissueTargets(quarter: Quarter): List<LedgerEntry> {
    val done = entries.filter { it.quarter == quarter }.map { it.devicePublic }.toSet()
    val previous = quarter.previous()
    return entries
        .filter { it.quarter == previous && it.devicePublic !in done }
        .associateBy { it.devicePublic }
        .values
        .filter { it.status == LedgerEntry.Status.ISSUED }
        .sortedWith(compareBy({ it.dept }, { it.name }))
  }

  class Merged(val ledger: Ledger, val added: Int, val updated: Int)

  /** 백업과 합친다. 같은 줄은 나중에 고친 쪽 하나만 남긴다. */
  fun merge(other: Ledger): Merged {
    val byId = entries.associateByTo(LinkedHashMap()) { it.id }
    var added = 0
    var updated = 0
    for (e in other.entries) {
      val mine = byId[e.id]
      if (mine == null) added++ else if (e.updatedAt > mine.updatedAt) updated++ else continue
      byId[e.id] = e
    }
    return Merged(Ledger(byId.values.toList()), added, updated)
  }

  // ---------------------------------------------------------------- 저장 형식

  fun toBytes(): ByteArray {
    val bytes = ByteArrayOutputStream()
    DataOutputStream(bytes).apply {
      writeByte(VERSION)
      writeInt(entries.size)
      for (e in entries) {
        writeUTF(e.id)
        writeLong(e.issuedAt)
        writeLong(e.updatedAt)
        writeShort(e.quarter.year)
        writeByte(e.quarter.q)
        writeUTF(e.dept)
        writeUTF(e.name)
        write(e.devicePublic.hexToBytes())
        writeByte(e.status.ordinal)
      }
    }
    return bytes.toByteArray()
  }

  companion object {
    private const val VERSION = 1

    fun fromBytes(bytes: ByteArray): Ledger {
      val input = DataInputStream(ByteArrayInputStream(bytes))
      try {
        if (input.readUnsignedByte() != VERSION) {
          throw ActivationException(Reason.UNSUPPORTED_VERSION)
        }
        val entries =
            List(input.readInt()) {
              LedgerEntry(
                  id = input.readUTF(),
                  issuedAt = input.readLong(),
                  updatedAt = input.readLong(),
                  quarter = Quarter(input.readUnsignedShort(), input.readUnsignedByte()),
                  dept = input.readUTF(),
                  name = input.readUTF(),
                  devicePublic =
                      ByteArray(ActivationCore.PUBLIC_KEY_LENGTH)
                          .also(input::readFully)
                          .toHex(),
                  status =
                      LedgerEntry.Status.entries.getOrNull(input.readUnsignedByte())
                          ?: throw ActivationException(Reason.DAMAGED, "status"),
              )
            }
        return Ledger(entries)
      } catch (e: IOException) {
        throw ActivationException(Reason.DAMAGED, "ledger")
      } catch (e: IllegalArgumentException) {
        throw ActivationException(Reason.DAMAGED, "ledger")
      }
    }
  }
}

internal fun Quarter.previous(): Quarter = if (q == 1) Quarter(year - 1, 4) else Quarter(year, q - 1)

/** "2026Q4" */
internal fun Quarter.code(): String = "${year}Q$q"

internal fun quarterOf(code: String): Quarter {
  val match =
      Regex("(\\d{4})Q([1-4])").matchEntire(code)
          ?: throw ActivationException(Reason.INVALID_INPUT, "quarter")
  return Quarter(match.groupValues[1].toInt(), match.groupValues[2].toInt())
}

internal fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it.toInt() and 0xff) }

internal fun String.hexToBytes(): ByteArray {
  if (length % 2 != 0 || any { Character.digit(it, 16) < 0 }) {
    throw ActivationException(Reason.INVALID_INPUT, "hex")
  }
  return ByteArray(length / 2) { substring(it * 2, it * 2 + 2).toInt(16).toByte() }
}
