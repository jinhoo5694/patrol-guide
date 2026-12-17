package com.patrolguide.admin

import com.patrolguide.activation.ActivationCore
import com.patrolguide.activation.ActivationException
import com.patrolguide.activation.ActivationException.Reason
import com.patrolguide.activation.AdminKey
import com.patrolguide.activation.Quarter
import java.io.ByteArrayInputStream
import java.io.IOException
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.time.Instant
import java.util.zip.ZipInputStream
import javax.xml.parsers.DocumentBuilderFactory
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import org.w3c.dom.Element

/** 관리자 앱의 잠금, 발급 대장, 백업 합치기, 내보내기 */
class AdminLogicTest {
  private val q3 = Quarter(2026, 3)
  private val q4 = Quarter(2026, 4)
  private val q1 = Quarter(2027, 1)
  private val password = "시험용 비밀번호".toCharArray()

  private fun device() =
      ActivationCore.encodePublic(ActivationCore.generateKeyPair().public as ECPublicKey).toHex()

  private fun entry(
      id: String,
      at: Long,
      device: String,
      quarter: Quarter = q4,
      dept: String = "시험지구대",
      name: String = "경위 홍길동",
      status: LedgerEntry.Status = LedgerEntry.Status.ISSUED,
      updatedAt: Long = at,
  ) = LedgerEntry(id, at, updatedAt, quarter, dept, name, device, status)

  private fun expect(reason: Reason, block: () -> Unit) {
    try {
      block()
    } catch (e: ActivationException) {
      assertEquals(reason, e.reason)
      return
    }
    fail("expected $reason")
  }

  // ---- 비밀번호로 잠그기

  @Test
  fun boxOpensOnAnotherPhoneWithTheSamePassword() {
    val box = PasswordBox.create(password, 1000)
    val sealed = box.seal("backup", "내용".toByteArray())
    assertTrue(box.matches(sealed))
    assertArrayEquals("내용".toByteArray(), box.open("backup", sealed))

    val other = PasswordBox.forFile(password, sealed)
    assertArrayEquals("내용".toByteArray(), other.open("backup", sealed))
    // 다른 휴대폰은 같은 비밀번호를 써도 소금이 달라 자기 파일로 보지 않는다.
    assertFalse(PasswordBox.create(password, 1000).matches(sealed))
  }

  @Test
  fun boxRejectsWrongPasswordPurposeAndDamage() {
    val box = PasswordBox.create(password, 1000)
    val sealed = box.seal("backup", ByteArray(10))
    expect(Reason.BAD_PASSWORD) {
      PasswordBox.forFile("다른 비밀번호".toCharArray(), sealed).open("backup", sealed)
    }
    expect(Reason.BAD_PASSWORD) { box.open("ledger", sealed) }
    expect(Reason.BAD_PASSWORD) {
      box.open("backup", sealed.copyOf().also { it[it.size - 1] = (it.last() + 1).toByte() })
    }
    expect(Reason.DAMAGED) { PasswordBox.forFile(password, "PGAK".toByteArray()) }
    expect(Reason.DAMAGED) { PasswordBox.forFile(password, sealed.copyOfRange(0, 30)) }
    expect(Reason.INVALID_INPUT) { PasswordBox.create(CharArray(0)) }
  }

  // ---- 앱 비밀번호 변경

  /** 메모리에 두는 파일. failAt번째 쓰기에서 실패한다. afterWrite면 쓴 다음에 실패한다. */
  private class MemoryFiles : VaultFiles {
    val map = HashMap<String, ByteArray>()
    var writes = 0
    var failAt = -1
    var afterWrite = false

    override fun exists(name: String) = name in map

    override fun read(name: String) = map[name] ?: throw IOException("no file: $name")

    override fun write(name: String, bytes: ByteArray) {
      val fail = writes++ == failAt
      if (fail && !afterWrite) throw IOException("disk full")
      map[name] = bytes
      if (fail) throw IOException("stopped")
    }

    override fun delete(name: String) {
      map.remove(name)
    }
  }

  private val newPassword = "새로 정한 비밀번호".toCharArray()

  private fun adminKey() =
      ActivationCore.generateKeyPair().let {
        AdminKey(
            q4,
            ActivationCore.encodePrivate(it.private as ECPrivateKey),
            ActivationCore.encodePublic(it.public as ECPublicKey),
            ByteArray(32) { i -> i.toByte() },
        )
      }

  /** 분기 키 하나와 대장 한 줄이 든 보관함 */
  private fun vault(files: VaultFiles) =
      AdminVault(files, 1000).apply {
        create(password)
        saveKeys(listOf(adminKey()))
        saveLedger(Ledger(listOf(entry("1", 1, device()))))
      }

  private fun assertOpensOnlyWith(files: VaultFiles, right: CharArray, wrong: CharArray) {
    expect(Reason.BAD_PASSWORD) { AdminVault(files, 1000).unlock(wrong) }
    val vault = AdminVault(files, 1000).apply { unlock(right) }
    assertEquals(listOf(q4), vault.keys.map { it.quarter })
    assertEquals(listOf("1"), vault.ledger.entries.map { it.id })
  }

  @Test
  fun wrongCurrentPasswordChangesNothing() {
    val files = MemoryFiles()
    val vault = vault(files)
    val before = HashMap(files.map)
    try {
      vault.changePassword(newPassword, newPassword)
      fail("expected WRONG_CURRENT_PASSWORD")
    } catch (e: AdminException) {
      assertEquals("WRONG_CURRENT_PASSWORD", e.code)
    }
    expect(Reason.INVALID_INPUT) { vault.changePassword(password, "1234567".toCharArray()) }
    assertEquals(before, files.map)
    assertOpensOnlyWith(files, password, newPassword)
  }

  @Test
  fun changedPasswordOpensEverythingAndOldOneIsRejected() {
    val files = MemoryFiles()
    val vault = vault(files)
    vault.changePassword(password, newPassword)
    assertEquals(setOf("check", "keys", "ledger"), files.map.keys)
    assertOpensOnlyWith(files, newPassword, password)
    // 바꾼 뒤 열린 채로 저장한 것도 새 비밀번호로 열린다.
    vault.saveLedger(vault.ledger.add(entry("2", 2, device())))
    val again = AdminVault(files, 1000).apply { unlock(newPassword) }
    assertEquals(listOf("1", "2"), again.ledger.entries.map { it.id })
  }

  @Test
  fun interruptedChangeAlwaysLeavesOneWorkingPassword() {
    // 쓰는 순서: 옆자리 두 개, check, 제자리 두 개
    for (after in listOf(false, true)) {
      for (step in 0..4) {
        val files = MemoryFiles()
        val vault = vault(files)
        files.writes = 0
        files.failAt = step
        files.afterWrite = after
        val changed =
            try {
              vault.changePassword(password, newPassword)
              true
            } catch (e: IOException) {
              false
            }
        val label = "step $step after $after"
        assertEquals(label, step > 2 || (step == 2 && after), changed)
        val (right, wrong) =
            if (changed) newPassword to password else password to newPassword
        // 앱이 꺼졌다 다시 열린 경우
        assertOpensOnlyWith(MemoryFiles().also { it.map.putAll(files.map) }, right, wrong)
        // 열어 둔 채로 계속 쓰다가 다시 바꾼 경우
        vault.saveLedger(vault.ledger)
        vault.changePassword(right, "세 번째 비밀번호".toCharArray())
        assertOpensOnlyWith(files, "세 번째 비밀번호".toCharArray(), right)
        assertEquals(label, setOf("check", "keys", "ledger"), files.map.keys)
      }
    }
  }

  @Test
  fun backupAfterChangeRestoresWithNewPasswordOnly() {
    val vault = vault(MemoryFiles())
    val oldTag = vault.box.tag
    val oldBackup = vault.box.seal("backup", vault.ledger.toBytes())
    vault.changePassword(password, newPassword)
    val backup = vault.box.seal("backup", vault.ledger.toBytes())

    // 같은 이름의 백업 파일을 갱신하고, 예전 백업은 이 설치의 것이라도 그때의 비밀번호를 묻는다.
    assertEquals(oldTag, vault.box.tag)
    assertFalse(vault.box.matches(oldBackup))

    fun restore(with: CharArray, bytes: ByteArray) =
        Ledger().merge(
            Ledger.fromBytes(PasswordBox.forFile(with, bytes).open("backup", bytes)))
    assertEquals(1, restore(newPassword, backup).added)
    expect(Reason.BAD_PASSWORD) { restore(password, backup) }
    assertEquals(1, restore(password, oldBackup).added)
    expect(Reason.BAD_PASSWORD) { restore(newPassword, oldBackup) }
  }

  // ---- 분기 키 보관

  @Test
  fun adminKeysRoundTrip() {
    val keys =
        listOf(q4, q1).map {
          val pair = ActivationCore.generateKeyPair()
          AdminKey(
              it,
              ActivationCore.encodePrivate(pair.private as ECPrivateKey),
              ActivationCore.encodePublic(pair.public as ECPublicKey),
              ByteArray(32) { i -> i.toByte() },
          )
        }
    val back = AdminKeys.fromBytes(AdminKeys.toBytes(keys))
    assertEquals(listOf(q4, q1), back.map { it.quarter })
    back.zip(keys).forEach { (a, b) ->
      assertArrayEquals(b.adminPrivate, a.adminPrivate)
      assertArrayEquals(b.adminPublic, a.adminPublic)
      assertArrayEquals(b.contentKey, a.contentKey)
    }
    assertTrue(AdminKeys.fromBytes(ByteArray(0)).isEmpty())
    expect(Reason.DAMAGED) { AdminKeys.fromBytes(ByteArray(98)) }
  }

  // ---- 대장

  @Test
  fun ledgerRoundTrip() {
    val ledger =
        Ledger(
            listOf(
                entry("b", 2000, device(), dept = ""),
                entry("a", 1000, device(), q1, status = LedgerEntry.Status.EXCLUDED),
            ))
    assertEquals(listOf("a", "b"), ledger.entries.map { it.id })
    assertEquals(ledger.entries, Ledger.fromBytes(ledger.toBytes()).entries)
    assertTrue(Ledger.fromBytes(Ledger().toBytes()).entries.isEmpty())
    val bytes = ledger.toBytes()
    expect(Reason.DAMAGED) { Ledger.fromBytes(bytes.copyOfRange(0, bytes.size - 1)) }
    expect(Reason.UNSUPPORTED_VERSION) { Ledger.fromBytes(byteArrayOf(9)) }
  }

  @Test
  fun rowsAreNumberedAndReissuesMarkedWithinAQuarter() {
    val a = device()
    val rows =
        Ledger(
                listOf(
                    entry("1", 1, a, q4),
                    entry("2", 2, device(), q4),
                    entry("3", 3, a, q4),
                    entry("4", 4, a, q1),
                    entry("5", 5, device(), q1, status = LedgerEntry.Status.EXCLUDED),
                ))
            .rows()
    assertEquals(listOf(1, 2, 3, 4, 5), rows.map { it.number })
    assertEquals(
        listOf("발급", "발급", "재발급", "발급", "제외"), rows.map(LedgerTable::status))
  }

  @Test
  fun lastIssuedSkipsExclusions() {
    val a = device()
    val ledger =
        Ledger(
            listOf(
                entry("1", 1, a),
                entry("2", 2, a, q1, status = LedgerEntry.Status.EXCLUDED),
            ))
    assertEquals("1", ledger.lastIssued(a)?.id)
    assertEquals(null, ledger.lastIssued(device()))
  }

  @Test
  fun reissueTargetsAreLastQuartersDevicesNotHandledYet() {
    val done = device()
    val excluded = device()
    val waiting = device()
    val droppedLastQuarter = device()
    val older = device()
    val ledger =
        Ledger(
            listOf(
                entry("1", 1, older, q3),
                entry("2", 2, done),
                entry("3", 3, excluded),
                entry("4", 4, waiting, name = "처음 이름"),
                entry("5", 5, waiting, name = "고친 이름"),
                entry("6", 6, droppedLastQuarter, status = LedgerEntry.Status.EXCLUDED),
                entry("7", 7, done, q1),
                entry("8", 8, excluded, q1, status = LedgerEntry.Status.EXCLUDED),
            ))
    assertEquals(listOf("5"), ledger.reissueTargets(q1).map { it.id })
    assertEquals(listOf("1"), ledger.reissueTargets(q4).map { it.id })
    assertTrue(ledger.reissueTargets(q3).isEmpty())
  }

  @Test
  fun mergeRemovesDuplicatesAndKeepsTheLaterEdit() {
    val a = device()
    val phone =
        Ledger(
            listOf(
                entry("1", 1, a, name = "휴대폰에서 고침", updatedAt = 50),
                entry("2", 2, a, name = "옛 이름"),
            ))
    val backup =
        Ledger(
            listOf(
                entry("1", 1, a, name = "백업의 옛 이름", updatedAt = 1),
                entry("2", 2, a, name = "백업에서 고침", updatedAt = 60),
                entry("3", 3, a),
            ))
    val merged = phone.merge(backup)
    assertEquals(1, merged.added)
    assertEquals(1, merged.updated)
    assertEquals(
        listOf("휴대폰에서 고침", "백업에서 고침", "경위 홍길동"),
        merged.ledger.entries.map { it.name },
    )
    // 같은 백업을 다시 불러와도 늘지 않는다.
    val again = merged.ledger.merge(backup)
    assertEquals(0, again.added + again.updated)
    assertEquals(3, again.ledger.entries.size)
  }

  // ---- 분기와 16진수

  @Test
  fun quarterCodeAndHex() {
    assertEquals(Quarter(2026, 4), q1.previous())
    assertEquals(q3, q4.previous())
    assertEquals("2026Q4", q4.code())
    assertEquals(q4, quarterOf("2026Q4"))
    expect(Reason.INVALID_INPUT) { quarterOf("2026Q5") }
    assertArrayEquals(byteArrayOf(0, -1, 16), "00ff10".hexToBytes())
    assertEquals("00ff10", byteArrayOf(0, -1, 16).toHex())
    expect(Reason.INVALID_INPUT) { "0g".hexToBytes() }
    expect(Reason.INVALID_INPUT) { "000".hexToBytes() }
  }

  // ---- 내보내기

  private val sample by lazy {
    val at = Instant.parse("2026-12-17T05:20:00Z").toEpochMilli()
    Ledger(
            listOf(
                entry("1", at, device(), dept = "시험지구대, \"1팀\"", name = "=1+1"),
                entry("2", at + 60_000, device(), dept = "<A&B>", name = "경위 홍길동"),
            ))
        .rows()
  }

  @Test
  fun csvHasBomAndIsSafeInExcel() {
    val bytes = LedgerTable.csv(sample)
    assertArrayEquals(
        byteArrayOf(0xEF.toByte(), 0xBB.toByte(), 0xBF.toByte()), bytes.copyOfRange(0, 3))
    val lines = String(bytes, Charsets.UTF_8).substring(1).split("\r\n")
    assertEquals("번호,발급 일시,분기,소속,계급·성명,기기 번호,상태", lines[0])
    val number = sample[0].entry.deviceNumber
    assertEquals(
        "1,2026-12-17 14:20,2026년 4분기,\"시험지구대, \"\"1팀\"\"\",'=1+1,$number,발급", lines[1])
    assertEquals(4, lines.size)
    assertEquals("", lines[3])
  }

  @Test
  fun xlsxIsAValidZipWithTheSameCells() {
    val parts = HashMap<String, ByteArray>()
    ZipInputStream(ByteArrayInputStream(LedgerTable.xlsx(sample))).use { zip ->
      while (true) {
        val next = zip.nextEntry ?: break
        parts[next.name] = zip.readBytes()
      }
    }
    assertEquals(
        setOf(
            "[Content_Types].xml",
            "_rels/.rels",
            "xl/workbook.xml",
            "xl/_rels/workbook.xml.rels",
            "xl/styles.xml",
            "xl/worksheets/sheet1.xml",
        ),
        parts.keys,
    )
    val parser = DocumentBuilderFactory.newInstance()
    parts.values.forEach { parser.newDocumentBuilder().parse(ByteArrayInputStream(it)) }
    val rows =
        parser
            .newDocumentBuilder()
            .parse(ByteArrayInputStream(parts["xl/worksheets/sheet1.xml"]))
            .getElementsByTagName("row")
    val cells =
        (0 until rows.length).map { r ->
          val list = (rows.item(r) as Element).getElementsByTagName("c")
          (0 until list.length).map { list.item(it).textContent }
        }
    assertEquals(listOf(LedgerTable.HEADER) + sample.map(LedgerTable::cells), cells)
  }
}
