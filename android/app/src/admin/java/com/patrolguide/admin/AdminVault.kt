package com.patrolguide.admin

import com.patrolguide.activation.ActivationCore
import com.patrolguide.activation.ActivationException
import com.patrolguide.activation.ActivationException.Reason
import com.patrolguide.activation.AdminKey
import java.io.IOException

/** 보관함이 쓰는 파일들. 한 파일의 쓰기는 다 되거나 전혀 안 되어야 한다. */
interface VaultFiles {
  fun exists(name: String): Boolean

  fun read(name: String): ByteArray

  fun write(name: String, bytes: ByteArray)

  fun delete(name: String)
}

/**
 * 앱 비밀번호로 잠근 보관함: 분기 키(keys)와 발급 대장(ledger).
 *
 * 어느 비밀번호로 여는지는 check 파일 하나가 정한다. 비밀번호를 바꿀 때는 새로 잠근 두 파일을
 * 옆자리(.next)에 먼저 써 두고 check를 바꾼다. check를 바꾸기 전에 멈추면 예전 비밀번호로,
 * 바꾼 뒤에 멈추면 새 비밀번호로 모두 열린다.
 * 안드로이드 API에 의존하지 않는다.
 */
class AdminVault(
    private val files: VaultFiles,
    private val iterations: Int = ActivationCore.ADMIN_KDF_ITERATIONS,
) {
  private class Session(val box: PasswordBox, val keys: List<AdminKey>, val ledger: Ledger)

  private var session: Session? = null

  val exists: Boolean get() = files.exists(CHECK)

  val isOpen: Boolean get() = session != null

  val box: PasswordBox get() = open().box

  val keys: List<AdminKey> get() = open().keys

  val ledger: Ledger get() = open().ledger

  private fun open(): Session = session ?: throw AdminException("LOCKED")

  fun create(password: CharArray) {
    if (exists) throw AdminException("FAILED")
    requireLength(password)
    val box = PasswordBox.create(password, iterations)
    files.write(KEYS, sealKeys(box, emptyList()))
    files.write(LEDGER, sealLedger(box, Ledger()))
    // 맨 마지막에 쓴다. 이 파일이 있어야 비밀번호를 만든 것으로 본다.
    files.write(CHECK, sealCheck(box))
    session = Session(box, emptyList(), Ledger())
  }

  /** 비밀번호가 틀리면 BAD_PASSWORD. */
  fun unlock(password: CharArray) {
    val box = verified(password)
    session =
        Session(
            box,
            AdminKeys.fromBytes(box.open(KEYS, current(box, KEYS))),
            Ledger.fromBytes(box.open(LEDGER, current(box, LEDGER))),
        )
    tryFinishChange(box)
  }

  fun lock() {
    session = null
  }

  fun saveKeys(next: List<AdminKey>) {
    val s = open()
    files.write(KEYS, sealKeys(s.box, next))
    session = Session(s.box, next, s.ledger)
  }

  fun saveLedger(next: Ledger) {
    val s = open()
    files.write(LEDGER, sealLedger(s.box, next))
    session = Session(s.box, s.keys, next)
  }

  /** 현재 비밀번호가 틀리면 WRONG_CURRENT_PASSWORD. 실패하면 예전 비밀번호가 그대로 남는다. */
  fun changePassword(current: CharArray, next: CharArray) {
    val s = open()
    requireLength(next)
    try {
      verified(current)
    } catch (e: ActivationException) {
      throw if (e.reason == Reason.BAD_PASSWORD) AdminException("WRONG_CURRENT_PASSWORD") else e
    }
    // 지난 변경이 덜 옮겨졌으면 옆자리 파일이 유일한 사본일 수 있다. 덮어쓰기 전에 끝낸다.
    finishChange(s.box)

    val box = PasswordBox.create(next, iterations, sameTagAs = s.box)
    try {
      writeChecked(box, KEYS + NEXT, sealKeys(box, s.keys))
      writeChecked(box, LEDGER + NEXT, sealLedger(box, s.ledger))
      writeChecked(box, CHECK, sealCheck(box))
    } catch (e: Exception) {
      // check가 바뀌지 않았으면 옆자리 파일은 쓰이지 않고 다음 변경 때 정리된다.
      if (!box.matches(files.read(CHECK))) throw e
    }
    session = Session(box, s.keys, s.ledger)
    tryFinishChange(box)
  }

  private fun requireLength(password: CharArray) {
    if (password.size < MIN_PASSWORD) throw ActivationException(Reason.INVALID_INPUT, "password")
  }

  private fun verified(password: CharArray): PasswordBox {
    val check = files.read(CHECK)
    return PasswordBox.forFile(password, check).also { it.open(CHECK, check) }
  }

  /** 지금 비밀번호로 잠근 쪽의 파일 */
  private fun current(box: PasswordBox, name: String): ByteArray {
    val main = files.read(name)
    if (box.matches(main) || !files.exists(name + NEXT)) return main
    return files.read(name + NEXT).takeIf(box::matches) ?: main
  }

  /** 옆자리 파일을 제자리로 옮긴다. 여러 번 해도 결과가 같다. */
  private fun finishChange(box: PasswordBox) {
    for (name in listOf(KEYS, LEDGER)) {
      if (!files.exists(name + NEXT)) continue
      if (!box.matches(files.read(name))) writeChecked(box, name, current(box, name))
      files.delete(name + NEXT)
    }
  }

  /** 옮기지 못해도 [current]가 옆자리 파일을 읽으므로 쓰는 데 지장이 없다. 다음에 열 때 다시 한다. */
  private fun tryFinishChange(box: PasswordBox) {
    try {
      finishChange(box)
    } catch (_: Exception) {}
  }

  /** 쓴 뒤 다시 읽어 본다. 파일 바꾸기가 실패해도 예외를 내지 않는 안드로이드 버전이 있다. */
  private fun writeChecked(box: PasswordBox, name: String, bytes: ByteArray) {
    files.write(name, bytes)
    if (!box.matches(bytes) || !files.read(name).contentEquals(bytes)) {
      throw IOException("not written: $name")
    }
  }

  private fun sealKeys(box: PasswordBox, keys: List<AdminKey>) =
      box.seal(KEYS, AdminKeys.toBytes(keys))

  private fun sealLedger(box: PasswordBox, ledger: Ledger) = box.seal(LEDGER, ledger.toBytes())

  private fun sealCheck(box: PasswordBox) = box.seal(CHECK, ByteArray(0))

  companion object {
    const val MIN_PASSWORD = 8
    private const val CHECK = "check"
    private const val KEYS = "keys"
    private const val LEDGER = "ledger"
    private const val NEXT = ".next"
  }
}
