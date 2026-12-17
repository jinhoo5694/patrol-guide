package com.patrolguide.activation

import com.patrolguide.activation.ActivationException.Reason
import java.security.MessageDigest
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.util.Properties
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * 분기 빌드 스크립트(TypeScript)가 만든 파일을 앱(Kotlin)이 읽는지 확인한다.
 * 시험용 파일은 scripts/quarter/make-fixtures.ts 로 만든다 (src/test/resources/activation).
 */
class ContentPackTest {
  private val quarter = Quarter(2027, 1)

  private fun resource(name: String): ByteArray =
      javaClass.getResourceAsStream("/activation/$name")!!.use { it.readBytes() }

  private val props: Properties by lazy {
    Properties().also { p -> javaClass.getResourceAsStream("/activation/fixture.properties")!!.use { p.load(it.reader(Charsets.UTF_8)) } }
  }

  private fun hex(key: String): ByteArray {
    val s = props.getProperty(key)
    return ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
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

  @Test
  fun readsPackWrittenByBuildScript() {
    val pack = ContentPack.open(resource("fixture.pack"), hex("contentKey"), quarter)
    assertEquals(quarter, pack.quarter)
    assertEquals(
        listOf("assets/big.bin", "assets/forms/warning/stalking.png", "content.json", "empty.bin", "manifest.json"),
        pack.names,
    )
    assertEquals(
        "{\"title\":\"관계성범죄 현장 매뉴얼\",\"schemaVersion\":3}\n",
        String(pack.read("content.json"), Charsets.UTF_8),
    )
    val png = pack.read("assets/forms/warning/stalking.png")
    assertArrayEquals(byteArrayOf(0x89.toByte(), 0x50, 0x4e, 0x47), png.copyOfRange(0, 4))
    val big = pack.read("assets/big.bin")
    assertEquals(200_000, big.size)
    assertArrayEquals(hex("bigSha256"), MessageDigest.getInstance("SHA-256").digest(big))
    assertEquals(0, pack.read("empty.bin").size)
    assertTrue(pack.contains("manifest.json"))
    assertFalse(pack.contains("nope"))
    expect(Reason.INVALID_INPUT) { pack.read("nope") }
  }

  @Test
  fun wrongKeyOrQuarterIsRejected() {
    val bytes = resource("fixture.pack")
    assertEquals(quarter, ContentPack.peekQuarter(bytes))
    expect(Reason.AUTH_FAILED) { ContentPack.open(bytes, ByteArray(32), quarter) }
    expect(Reason.WRONG_QUARTER) { ContentPack.open(bytes, hex("contentKey"), Quarter(2027, 2)) }
    expect(Reason.INVALID_INPUT) { ContentPack.open(bytes, ByteArray(16), quarter) }
    expect(Reason.DAMAGED) { ContentPack.open("not a pack at all, just text".toByteArray(), hex("contentKey")) }
    expect(Reason.DAMAGED) { ContentPack.open(ByteArray(3), hex("contentKey")) }
  }

  @Test
  fun packDoesNotShowContentOrNamesInPlainText() {
    val text = String(resource("fixture.pack"), Charsets.ISO_8859_1)
    assertFalse(text.contains("content.json"))
    assertFalse(text.contains("stalking"))
    assertFalse(text.contains("schemaVersion"))
  }

  @Test
  fun damagedPackIsRejected() {
    val original = resource("fixture.pack")
    val key = hex("contentKey")
    // 머리말과 목차 구간은 모든 바이트를, 파일 구간은 띄엄띄엄 바꿔 본다.
    val positions = (0 until 400).toList() + (400 until original.size step 997).toList() + listOf(original.size - 1)
    for (i in positions) {
      val copy = original.copyOf()
      copy[i] = (copy[i].toInt() xor 0x01).toByte()
      try {
        val pack = ContentPack.open(copy, key, quarter)
        for (name in pack.names) pack.read(name)
        fail("byte $i accepted")
      } catch (e: ActivationException) {}
    }
    expect(Reason.DAMAGED) { ContentPack.open(original.copyOfRange(0, 20), key, quarter) }
    try {
      val cut = ContentPack.open(original.copyOfRange(0, original.size - 10), key, quarter)
      for (name in cut.names) cut.read(name)
      fail("truncated pack accepted")
    } catch (e: ActivationException) {}
  }

  @Test
  fun adminKeyFileWrittenByBuildScriptOpensAndIssues() {
    val password = String(hex("password"), Charsets.UTF_8).toCharArray()
    val admin = ActivationCore.openAdminKey(resource("fixture.pgak"), password)
    assertEquals(quarter, admin.quarter)
    assertArrayEquals(hex("adminPrivate"), admin.adminPrivate)
    assertArrayEquals(hex("adminPublic"), admin.adminPublic)
    assertArrayEquals(hex("contentKey"), admin.contentKey)
    expect(Reason.BAD_PASSWORD) { ActivationCore.openAdminKey(resource("fixture.pgak"), "틀린 비밀번호".toCharArray()) }

    // 처음부터 끝까지: 키 파일로 승인을 발급하고, 기기에서 열어 나온 열쇠로 묶음을 연다.
    val pair = ActivationCore.generateKeyPair()
    val devicePublic = ActivationCore.encodePublic(pair.public as ECPublicKey)
    val approval = ActivationCore.issueApproval(admin, devicePublic)
    val contentKey =
        ActivationCore.openApproval(pair.private as ECPrivateKey, devicePublic, hex("adminPublic"), quarter, approval)
    val pack = ContentPack.open(resource("fixture.pack"), contentKey, quarter)
    assertTrue(String(pack.read("content.json"), Charsets.UTF_8).contains("관계성범죄 현장 매뉴얼"))
  }
}
