package com.patrolguide.activation

import com.patrolguide.activation.ActivationException.Reason
import java.security.MessageDigest
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.time.Instant
import java.time.LocalDate
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class ActivationCoreTest {
  private val quarter = Quarter(2027, 1)

  private class Device {
    val pair = ActivationCore.generateKeyPair()
    val priv = pair.private as ECPrivateKey
    val pub = ActivationCore.encodePublic(pair.public as ECPublicKey)
  }

  private fun newAdmin(q: Quarter = quarter): AdminKey {
    val pair = ActivationCore.generateKeyPair()
    val contentKey = ByteArray(32) { (it * 7 + 1).toByte() }
    return AdminKey(
        q,
        ActivationCore.encodePrivate(pair.private as ECPrivateKey),
        ActivationCore.encodePublic(pair.public as ECPublicKey),
        contentKey,
    )
  }

  private fun expect(reason: Reason, block: () -> Unit) {
    try {
      block()
    } catch (e: ActivationException) {
      assertEquals(reason, e.reason)
      return
    }
    fail("expected $reason")
  }

  private fun hex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

  /** 본문을 고친 뒤 검사값을 다시 맞춘다. 공격자가 할 수 있는 조작을 흉내 낸다. */
  private fun refreshCheck(bytes: ByteArray): ByteArray {
    val body = bytes.copyOfRange(0, bytes.size - 4)
    return body + MessageDigest.getInstance("SHA-256").digest(body).copyOfRange(0, 4)
  }

  // ---- 정상 흐름

  @Test
  fun requestRoundTripKeepsKoreanText() {
    val d = Device()
    val bytes = ActivationCore.encodeRequest(ActivationRequest(quarter, d.pub, " 경안지구대 순찰5팀 ", "경위 홍길동"))
    val r = ActivationCore.decodeRequest(bytes)
    assertEquals(quarter, r.quarter)
    assertArrayEquals(d.pub, r.devicePublic)
    assertEquals("경안지구대 순찰5팀", r.dept)
    assertEquals("경위 홍길동", r.name)
    assertTrue(Regex("[0-9A-F]{4}-[0-9A-F]{4}").matches(r.deviceNumber))
    assertEquals(ActivationCore.deviceNumber(d.pub), r.deviceNumber)
  }

  @Test
  fun approvalOpensOnTheRequestingDevice() {
    val admin = newAdmin()
    val d = Device()
    val approval = ActivationCore.issueApproval(admin, d.pub)
    assertEquals(74, approval.size)
    val key = ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, approval)
    assertArrayEquals(admin.contentKey, key)
  }

  @Test
  fun reissueGivesDifferentBytesButSameKey() {
    val admin = newAdmin()
    val d = Device()
    val a = ActivationCore.issueApproval(admin, d.pub)
    val b = ActivationCore.issueApproval(admin, d.pub)
    assertFalse(a.contentEquals(b))
    assertArrayEquals(
        ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, a),
        ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, b),
    )
  }

  @Test
  fun fullFlowThroughTextCodes() {
    val admin = newAdmin()
    val d = Device()
    val requestText = ActivationCore.toText(ActivationCore.encodeRequest(ActivationRequest(quarter, d.pub, "", "순경 김철수")))
    val request = ActivationCore.decodeRequest(ActivationCore.fromText(requestText))
    val approvalText = ActivationCore.toText(ActivationCore.issueApproval(admin, request.devicePublic))
    assertEquals(119, approvalText.replace("-", "").length)
    val key = ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, ActivationCore.fromText(approvalText))
    assertArrayEquals(admin.contentKey, key)
  }

  // ---- 막아야 하는 경우

  @Test
  fun approvalForAnotherDeviceIsRejected() {
    val admin = newAdmin()
    val a = Device()
    val b = Device()
    val approval = ActivationCore.issueApproval(admin, a.pub)
    expect(Reason.WRONG_DEVICE) { ActivationCore.openApproval(b.priv, b.pub, admin.adminPublic, quarter, approval) }
  }

  @Test
  fun relabelledApprovalFailsAuthentication() {
    val admin = newAdmin()
    val a = Device()
    val b = Device()
    val approval = ActivationCore.issueApproval(admin, a.pub)
    // 기기 번호 칸을 b의 것으로 바꾸고 검사값까지 맞춰도 열리면 안 된다.
    MessageDigest.getInstance("SHA-256").digest(b.pub).copyInto(approval, 6, 0, 4)
    expect(Reason.AUTH_FAILED) {
      ActivationCore.openApproval(b.priv, b.pub, admin.adminPublic, quarter, refreshCheck(approval))
    }
  }

  @Test
  fun approvalFromAnotherAdminKeyIsRejected() {
    val admin = newAdmin()
    val other = newAdmin()
    val d = Device()
    val approval = ActivationCore.issueApproval(other, d.pub)
    expect(Reason.AUTH_FAILED) { ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, approval) }
  }

  @Test
  fun deviceCannotForgeItsOwnApprovalWithoutAdminKey() {
    val admin = newAdmin()
    val d = Device()
    // 사용자가 자기 키 쌍을 관리자 키인 척 써서 승인을 만들어도 apk 안의 관리자 공개키와 맞지 않는다.
    val fake = AdminKey(quarter, ActivationCore.encodePrivate(d.priv), d.pub, ByteArray(32))
    val forged = ActivationCore.issueApproval(fake, d.pub)
    expect(Reason.AUTH_FAILED) { ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, forged) }
  }

  @Test
  fun lastQuartersApprovalIsRejected() {
    val admin = newAdmin(Quarter(2026, 4))
    val d = Device()
    val approval = ActivationCore.issueApproval(admin, d.pub)
    expect(Reason.WRONG_QUARTER) { ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, approval) }
  }

  @Test
  fun quarterCannotBeRewritten() {
    val admin = newAdmin(Quarter(2026, 4))
    val d = Device()
    val approval = ActivationCore.issueApproval(admin, d.pub)
    approval[4] = 27
    approval[5] = 1
    expect(Reason.AUTH_FAILED) {
      ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, refreshCheck(approval))
    }
  }

  @Test
  fun requestInApprovalSlotAndViceVersa() {
    val admin = newAdmin()
    val d = Device()
    val request = ActivationCore.encodeRequest(ActivationRequest(quarter, d.pub, "", "순경 김철수"))
    val approval = ActivationCore.issueApproval(admin, d.pub)
    expect(Reason.WRONG_TYPE) { ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, request) }
    expect(Reason.WRONG_TYPE) { ActivationCore.decodeRequest(approval) }
    assertEquals(ActivationCore.TYPE_REQUEST, ActivationCore.peekType(request))
    assertEquals(ActivationCore.TYPE_APPROVAL, ActivationCore.peekType(approval))
  }

  @Test
  fun truncatedAndDamagedCodesAreToldApart() {
    val admin = newAdmin()
    val d = Device()
    val text = ActivationCore.toText(ActivationCore.issueApproval(admin, d.pub))
    expect(Reason.TRUNCATED) {
      ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, ActivationCore.fromText(text.substring(0, text.length - 20)))
    }
    expect(Reason.TRUNCATED) {
      ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, ActivationCore.fromText("PG"))
    }
    val i = 40
    val swapped = text.substring(0, i) + (if (text[i] == 'A') 'B' else 'A') + text.substring(i + 1)
    expect(Reason.DAMAGED) {
      ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, ActivationCore.fromText(swapped))
    }
    expect(Reason.DAMAGED) { ActivationCore.fromText("안녕하세요") }
    expect(Reason.DAMAGED) { ActivationCore.decodeRequest("hello world, not a code".toByteArray()) }
  }

  @Test
  fun everySingleByteFlipIsRejected() {
    val admin = newAdmin()
    val d = Device()
    val approval = ActivationCore.issueApproval(admin, d.pub)
    for (i in approval.indices) {
      val copy = approval.copyOf()
      copy[i] = (copy[i].toInt() xor 0x01).toByte()
      try {
        ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, copy)
        fail("byte $i accepted")
      } catch (e: ActivationException) {}
      // 검사값을 맞춰 다시 넣어도 열리면 안 된다 (검사값 자리 4바이트는 제외).
      if (i < approval.size - 4) {
        try {
          ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, refreshCheck(copy))
          fail("byte $i accepted after check refresh")
        } catch (e: ActivationException) {}
      }
    }
  }

  @Test
  fun requestValidation() {
    val d = Device()
    expect(Reason.INVALID_INPUT) { ActivationCore.encodeRequest(ActivationRequest(quarter, d.pub, "", "  ")) }
    expect(Reason.INVALID_INPUT) { ActivationCore.encodeRequest(ActivationRequest(quarter, d.pub, "가".repeat(21), "순경 김철수")) }
    ActivationCore.encodeRequest(ActivationRequest(quarter, d.pub, "가".repeat(20), "나".repeat(20)))
    expect(Reason.DAMAGED) { ActivationCore.encodeRequest(ActivationRequest(quarter, ByteArray(33), "", "순경 김철수")) }
    expect(Reason.INVALID_INPUT) { Quarter(2027, 5) }
  }

  // ---- 문자 코드

  @Test
  fun textCodeToleratesHowPeopleTypeAndPaste() {
    val bytes = ByteArray(74) { (it * 37 + 11).toByte() }
    val text = ActivationCore.toText(bytes)
    assertTrue(Regex("([0-9A-HJKMNP-TV-Z]{5}-)*[0-9A-HJKMNP-TV-Z]{1,5}").matches(text))
    assertArrayEquals(bytes, ActivationCore.fromText(text))
    val messy = text.lowercase().replace("-", " \n").replace('0', 'o').replace('1', 'l')
    assertArrayEquals(bytes, ActivationCore.fromText("  $messy\n"))
    for (n in 0..40) {
      val b = ByteArray(n) { (it * 5 + n).toByte() }
      assertArrayEquals(b, ActivationCore.fromText(ActivationCore.toText(b)))
    }
  }

  // ---- 키 형식

  @Test
  fun publicAndPrivateKeyEncodingRoundTrip() {
    repeat(50) {
      val pair = ActivationCore.generateKeyPair()
      val pub = pair.public as ECPublicKey
      val enc = ActivationCore.encodePublic(pub)
      assertEquals(33, enc.size)
      assertEquals(pub.w, ActivationCore.decodePublic(enc).w)
      val priv = pair.private as ECPrivateKey
      val scalar = ActivationCore.encodePrivate(priv)
      assertEquals(32, scalar.size)
      assertEquals(priv.s, ActivationCore.decodePrivate(scalar).s)
    }
    // x 값의 절반가량은 곡선 위에 없다. 그런 값은 거부하고, 곡선 위의 값은 그대로 되돌아와야 한다.
    var rejected = 0
    for (x in 1..40) {
      val candidate = ByteArray(33).also { it[0] = 2; it[32] = x.toByte() }
      try {
        assertArrayEquals(candidate, ActivationCore.encodePublic(ActivationCore.decodePublic(candidate)))
      } catch (e: ActivationException) {
        assertEquals(Reason.DAMAGED, e.reason)
        rejected++
      }
    }
    assertTrue(rejected in 5..35)
    expect(Reason.DAMAGED) { ActivationCore.decodePublic(ByteArray(33).also { it[0] = 4 }) }
    expect(Reason.DAMAGED) { ActivationCore.decodePublic(ByteArray(32)) }
  }

  @Test
  fun hkdfMatchesRfc5869TestCase1() {
    val okm =
        ActivationCore.hkdf(
            hex("0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b"),
            hex("000102030405060708090a0b0c"),
            hex("f0f1f2f3f4f5f6f7f8f9"),
            42,
        )
    assertArrayEquals(
        hex("3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865"),
        okm,
    )
  }

  // ---- 분기와 만료

  @Test
  fun quarterExpiresAtMidnightSeoulAfterItsLastDay() {
    assertEquals(Instant.parse("2027-03-31T15:00:00Z").toEpochMilli(), Quarter(2027, 1).expiresAtEpochMillis())
    assertEquals(Instant.parse("2027-12-31T15:00:00Z").toEpochMilli(), Quarter(2027, 4).expiresAtEpochMillis())
    assertEquals(LocalDate.of(2027, 3, 31), Quarter(2027, 1).lastDay())
    assertEquals(LocalDate.of(2027, 6, 30), Quarter(2027, 2).lastDay())
    assertEquals(Quarter(2028, 1), Quarter(2027, 4).next())
    assertEquals("2027년 1분기", Quarter(2027, 1).label)
    val end = Quarter(2027, 1).expiresAtEpochMillis()
    assertEquals(Quarter(2027, 1), Quarter.ofEpochMillis(end - 1))
    assertEquals(Quarter(2027, 2), Quarter.ofEpochMillis(end))
  }

  // ---- 관리자 키 파일

  @Test
  fun adminKeyFileRoundTripAndWrongPassword() {
    val admin = newAdmin()
    val file = ActivationCore.sealAdminKey(admin, "비밀번호 1234".toCharArray(), iterations = 1000)
    val opened = ActivationCore.openAdminKey(file, "비밀번호 1234".toCharArray())
    assertEquals(admin.quarter, opened.quarter)
    assertArrayEquals(admin.adminPrivate, opened.adminPrivate)
    assertArrayEquals(admin.adminPublic, opened.adminPublic)
    assertArrayEquals(admin.contentKey, opened.contentKey)
    expect(Reason.BAD_PASSWORD) { ActivationCore.openAdminKey(file, "비밀번호 1235".toCharArray()) }
    expect(Reason.DAMAGED) { ActivationCore.openAdminKey(file.copyOfRange(0, file.size - 1), "비밀번호 1234".toCharArray()) }
    expect(Reason.DAMAGED) { ActivationCore.openAdminKey("PGXX".toByteArray(), "x".toCharArray()) }
    val tampered = file.copyOf().also { it[5] = 28 }
    expect(Reason.BAD_PASSWORD) { ActivationCore.openAdminKey(tampered, "비밀번호 1234".toCharArray()) }
    expect(Reason.INVALID_INPUT) { ActivationCore.sealAdminKey(admin, CharArray(0)) }
  }

  @Test
  fun openedAdminKeyIssuesWorkingApprovals() {
    val admin = newAdmin()
    val opened = ActivationCore.openAdminKey(ActivationCore.sealAdminKey(admin, "pw".toCharArray(), iterations = 1000), "pw".toCharArray())
    val d = Device()
    val approval = ActivationCore.issueApproval(opened, d.pub)
    assertArrayEquals(admin.contentKey, ActivationCore.openApproval(d.priv, d.pub, admin.adminPublic, quarter, approval))
  }
}
