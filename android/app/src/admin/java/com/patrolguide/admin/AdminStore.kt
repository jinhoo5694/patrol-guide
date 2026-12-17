package com.patrolguide.admin

import android.content.Context
import android.net.Uri
import android.util.AtomicFile
import android.util.Log
import com.patrolguide.activation.ActivationCore
import com.patrolguide.activation.ActivationException
import com.patrolguide.activation.ActivationException.Reason
import com.patrolguide.activation.ActivationImages
import com.patrolguide.activation.ActivationRequest
import com.patrolguide.activation.AdminKey
import com.patrolguide.activation.AppClock
import com.patrolguide.activation.GalleryImage
import com.patrolguide.activation.KeystoreBox
import com.patrolguide.activation.Quarter
import java.io.File
import java.util.UUID

/** JS에 넘길 오류 코드가 있는 실패. detail은 문구에 넣을 값(분기 이름 등) */
class AdminException(val code: String, val detail: String = "") : Exception(code)

/**
 * 관리자 앱의 저장소. 설계는 docs/07-activation.md 6장.
 *
 * 키 파일에서 꺼낸 분기 키와 발급 대장을 앱 비밀번호로 잠그고([PasswordBox]), 그것을 다시
 * Android Keystore 키로 잠가 앱 내부에 둔다. 비밀번호로 열기 전에는 어느 것도 읽을 수 없다.
 */
class AdminStore(private val context: Context) {
  enum class Phase {
    /** 앱 비밀번호를 아직 만들지 않음 */
    NEW,
    LOCKED,
    OPEN,
  }

  class Issued(
      val entry: LedgerEntry,
      val image: GalleryImage,
      /** 활성화 키 코드(예비 수단). 저장하지 않는다. */
      val code: String,
  )

  private class Session(val box: PasswordBox, var keys: List<AdminKey>, var ledger: Ledger)

  private val dir = File(context.filesDir, "admin").apply { mkdirs() }
  private val backup = BackupFolder(context)
  private var session: Session? = null

  // ---------------------------------------------------------------- 잠금

  fun phase(): Phase =
      when {
        session != null -> Phase.OPEN
        File(dir, "$CHECK.bin").exists() -> Phase.LOCKED
        else -> Phase.NEW
      }

  fun create(password: CharArray) {
    if (phase() != Phase.NEW) throw AdminException("FAILED")
    if (password.size < MIN_PASSWORD) throw ActivationException(Reason.INVALID_INPUT, "password")
    val box = PasswordBox.create(password)
    write(KEYS, box.seal(KEYS, ByteArray(0)))
    write(LEDGER, box.seal(LEDGER, Ledger().toBytes()))
    // 맨 마지막에 쓴다. 이 파일이 있어야 비밀번호를 만든 것으로 본다.
    write(CHECK, box.seal(CHECK, ByteArray(0)))
    session = Session(box, emptyList(), Ledger())
  }

  /** 비밀번호가 틀리면 BAD_PASSWORD. */
  fun unlock(password: CharArray) {
    val check = read(CHECK)
    val box = PasswordBox.forFile(password, check)
    box.open(CHECK, check)
    session =
        Session(
            box,
            AdminKeys.fromBytes(box.open(KEYS, read(KEYS))),
            Ledger.fromBytes(box.open(LEDGER, read(LEDGER))),
        )
  }

  fun lock() {
    session = null
  }

  private fun open(): Session = session ?: throw AdminException("LOCKED")

  // ---------------------------------------------------------------- 분기 키

  fun hasAnyKey(): Boolean = open().keys.isNotEmpty()

  /** 아직 끝나지 않은 분기의 키. 이른 분기부터 */
  fun activeQuarters(): List<Quarter> {
    val now = AppClock.now(context)
    return open()
        .keys
        .map { it.quarter }
        .filter { it.expiresAtEpochMillis() > now }
        .sortedBy { it.code() }
  }

  /** 관리자 키 파일을 열어 보관한다. 같은 분기의 키가 있으면 바꾼다. */
  fun addKeyFile(bytes: ByteArray, password: CharArray): Quarter {
    val s = open()
    val key = ActivationCore.openAdminKey(bytes, password)
    if (key.quarter.expiresAtEpochMillis() <= AppClock.now(context)) {
      throw AdminException("KEY_EXPIRED", key.quarter.label)
    }
    val keys = s.keys.filter { it.quarter != key.quarter } + key
    write(KEYS, s.box.seal(KEYS, AdminKeys.toBytes(keys)))
    s.keys = keys
    return key.quarter
  }

  // ---------------------------------------------------------------- 발급

  val ledger: Ledger
    get() = open().ledger

  /** 이 신청에 발급할 수 있는지 본다. 끝난 분기이거나 그 분기의 키가 없으면 이유를 알린다. */
  fun checkRequest(request: ActivationRequest) {
    if (request.quarter.expiresAtEpochMillis() <= AppClock.now(context)) {
      throw AdminException("REQUEST_EXPIRED", request.quarter.label)
    }
    if (request.quarter !in activeQuarters()) {
      throw AdminException("NO_KEY", request.quarter.label)
    }
  }

  fun issue(devicePublic: String, quarter: Quarter, dept: String, name: String): Issued {
    val s = open()
    if (quarter !in activeQuarters()) throw AdminException("NO_KEY", quarter.label)
    val entry = newEntry(devicePublic, quarter, dept, name, LedgerEntry.Status.ISSUED)
    val public = devicePublic.hexToBytes()
    val approval = ActivationCore.issueApproval(s.keys.first { it.quarter == quarter }, public)
    val image = ActivationImages.saveApproval(context, quarter, public, entry.name, approval)
    try {
      saveLedger(s.ledger.add(entry))
    } catch (e: Exception) {
      // 대장에 남지 않은 활성화 키가 나가지 않게 한다.
      context.contentResolver.delete(image.uri, null, null)
      throw e
    }
    return Issued(entry, image, ActivationCore.toText(approval))
  }

  /** 재발급 대상에서 뺀다. 대장에 "제외"로 남는다. */
  fun exclude(devicePublic: String, quarter: Quarter, dept: String, name: String) {
    ActivationCore.decodePublic(devicePublic.hexToBytes())
    saveLedger(
        ledger.add(newEntry(devicePublic, quarter, dept, name, LedgerEntry.Status.EXCLUDED)))
  }

  fun updateEntry(id: String, dept: String, name: String) {
    val entry = ledger.entries.firstOrNull { it.id == id } ?: throw AdminException("FAILED")
    saveLedger(
        ledger.replace(
            entry.copy(
                dept = field(dept),
                name = requiredName(name),
                updatedAt = AppClock.now(context),
            )))
  }

  private fun newEntry(
      devicePublic: String,
      quarter: Quarter,
      dept: String,
      name: String,
      status: LedgerEntry.Status,
  ): LedgerEntry {
    val now = AppClock.now(context)
    return LedgerEntry(
        UUID.randomUUID().toString(),
        now,
        now,
        quarter,
        field(dept),
        requiredName(name),
        devicePublic.lowercase(),
        status,
    )
  }

  private fun field(text: String): String {
    val trimmed = text.trim()
    if (trimmed.toByteArray(Charsets.UTF_8).size > ActivationCore.MAX_FIELD_BYTES) {
      throw ActivationException(Reason.INVALID_INPUT, "field too long")
    }
    return trimmed
  }

  private fun requiredName(text: String): String =
      field(text).ifEmpty { throw ActivationException(Reason.INVALID_INPUT, "name") }

  /** 대장을 저장하고 백업 파일을 갱신한다. 백업에 실패해도 저장은 유지하고 실패 사실만 남긴다. */
  private fun saveLedger(next: Ledger) {
    val s = open()
    write(LEDGER, s.box.seal(LEDGER, next.toBytes()))
    s.ledger = next
    writeBackup()
  }

  // ---------------------------------------------------------------- 백업

  val backupState: BackupFolder.State
    get() = backup.state()

  fun setBackupFolder(tree: Uri) {
    open()
    backup.choose(tree)
    writeBackup()
  }

  private fun writeBackup() {
    val s = open()
    if (!backup.chosen) return
    backup.write(
        "키발급대장-백업-${s.box.tag}.pgbk",
        s.box.seal(BACKUP, s.ledger.toBytes()),
        AppClock.now(context),
    )
  }

  /** 이 설치에서 만든 백업이라 비밀번호를 다시 묻지 않아도 되는지 */
  fun isOwnBackup(bytes: ByteArray): Boolean = open().box.matches(bytes)

  /** 백업을 지금 대장과 합친다. 이 설치의 백업이면 비밀번호는 쓰지 않는다. */
  fun restore(bytes: ByteArray, password: CharArray): Ledger.Merged {
    val s = open()
    val box = if (s.box.matches(bytes)) s.box else PasswordBox.forFile(password, bytes)
    val merged = s.ledger.merge(Ledger.fromBytes(box.open(BACKUP, bytes)))
    saveLedger(merged.ledger)
    return merged
  }

  // ---------------------------------------------------------------- 파일

  private fun file(name: String) = AtomicFile(File(dir, "$name.bin"))

  private fun read(name: String): ByteArray = KeystoreBox.open(file(name).readFully())

  private fun write(name: String, bytes: ByteArray) {
    val target = file(name)
    val stream = target.startWrite()
    try {
      stream.write(KeystoreBox.seal(bytes))
      target.finishWrite(stream)
    } catch (e: Exception) {
      Log.w(TAG, "write failed: $name", e)
      target.failWrite(stream)
      throw e
    }
  }

  companion object {
    const val MIN_PASSWORD = 8
    private const val TAG = "PatrolAdmin"
    private const val CHECK = "check"
    private const val KEYS = "keys"
    private const val LEDGER = "ledger"
    private const val BACKUP = "backup"
  }
}
