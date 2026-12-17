package com.patrolguide.activation

import java.io.ByteArrayOutputStream
import java.math.BigInteger
import java.security.AlgorithmParameters
import java.security.KeyFactory
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPrivateKeySpec
import java.security.spec.ECPublicKeySpec
import java.time.LocalDate
import java.time.ZoneId
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * 활성화 요청·승인의 형식과 암호 계산. 설계는 docs/07-activation.md 4장.
 *
 * 안드로이드 API에 의존하지 않는 순수 JVM 코드다. 일반용 앱과 관리자 앱이 함께 쓰고,
 * 단위 테스트(android/app/src/test)로 검증한다. 기기 개인키를 Android Keystore로
 * 감싸 보관하는 일은 이 파일 밖(네이티브 모듈)에서 한다.
 */
class ActivationException(val reason: Reason, detail: String? = null) :
    Exception(if (detail == null) reason.name else "${reason.name}: $detail") {
  enum class Reason {
    /** 길이가 모자람. 문자 코드가 중간에 잘린 경우. */
    TRUNCATED,
    /** 형식이 아니거나 검사값이 맞지 않음. 글자가 바뀌었거나 다른 QR. */
    DAMAGED,
    /** 이 앱이 모르는 형식 버전. 앱이 더 오래된 경우. */
    UNSUPPORTED_VERSION,
    /** 요청 자리에 승인을, 승인 자리에 요청을 넣음. */
    WRONG_TYPE,
    /** 다른 분기의 것. */
    WRONG_QUARTER,
    /** 다른 기기에 발급된 승인. */
    WRONG_DEVICE,
    /** 암호 검증 실패. 위조됐거나 다른 관리자 키로 발급됨. */
    AUTH_FAILED,
    /** 관리자 키 파일의 비밀번호가 틀림. */
    BAD_PASSWORD,
    /** 입력값이 규칙에 맞지 않음. */
    INVALID_INPUT,
  }
}

/** 분기. 만료 시점은 분기 말일 24시(한국 시간)다. */
data class Quarter(val year: Int, val q: Int) {
  init {
    if (year !in 2000..2255 || q !in 1..4) {
      throw ActivationException(ActivationException.Reason.INVALID_INPUT, "quarter $year-$q")
    }
  }

  val label: String get() = "${year}년 ${q}분기"

  fun next(): Quarter = if (q == 4) Quarter(year + 1, 1) else Quarter(year, q + 1)

  /** 이 분기가 끝나는 순간(다음 분기 첫날 0시, 한국 시간)의 epoch millis. */
  fun expiresAtEpochMillis(): Long {
    val n = next()
    return LocalDate.of(n.year, (n.q - 1) * 3 + 1, 1).atStartOfDay(SEOUL).toInstant().toEpochMilli()
  }

  /** 분기의 마지막 날. 화면 표시용. */
  fun lastDay(): LocalDate {
    val n = next()
    return LocalDate.of(n.year, (n.q - 1) * 3 + 1, 1).minusDays(1)
  }

  internal fun toBytes(): ByteArray = byteArrayOf((year - 2000).toByte(), q.toByte())

  companion object {
    private val SEOUL: ZoneId = ZoneId.of("Asia/Seoul")

    fun ofEpochMillis(epochMillis: Long): Quarter {
      val d = java.time.Instant.ofEpochMilli(epochMillis).atZone(SEOUL).toLocalDate()
      return Quarter(d.year, (d.monthValue - 1) / 3 + 1)
    }

    internal fun fromBytes(b0: Byte, b1: Byte): Quarter {
      val year = 2000 + (b0.toInt() and 0xff)
      val q = b1.toInt() and 0xff
      if (q !in 1..4) throw ActivationException(ActivationException.Reason.DAMAGED, "quarter")
      return Quarter(year, q)
    }
  }
}

/** 활성화 요청의 내용. 비밀은 아니지만 요청자 이름이 들어 있다. */
class ActivationRequest(
    val quarter: Quarter,
    /** 기기 공개키, 압축 형식 33바이트. */
    val devicePublic: ByteArray,
    /** 소속. 비어 있을 수 있다. */
    val dept: String,
    /** 계급·성명. */
    val name: String,
) {
  /** 사람이 대조하는 기기 번호. 예: "A3F9-82C1". */
  val deviceNumber: String get() = ActivationCore.deviceNumber(devicePublic)
}

/** 관리자 키 파일을 연 결과. 한 분기에만 쓴다. */
class AdminKey(
    val quarter: Quarter,
    /** 관리자 개인키 스칼라 32바이트. */
    val adminPrivate: ByteArray,
    /** 관리자 공개키, 압축 형식 33바이트. 일반용 apk에 들어가는 값과 같다. */
    val adminPublic: ByteArray,
    /** 콘텐츠 열쇠 32바이트 (AES-256). */
    val contentKey: ByteArray,
)

object ActivationCore {
  const val FORMAT_VERSION = 1
  const val TYPE_REQUEST = 1
  const val TYPE_APPROVAL = 2
  const val PUBLIC_KEY_LENGTH = 33
  const val CONTENT_KEY_LENGTH = 32
  /** 소속, 계급·성명 각각의 최대 길이(UTF-8 바이트). 한글 20자. */
  const val MAX_FIELD_BYTES = 60

  private const val MAGIC0 = 'P'.code.toByte()
  private const val MAGIC1 = 'G'.code.toByte()
  private const val CHECK_LENGTH = 4
  private const val NONCE_LENGTH = 12
  private const val TAG_BITS = 128
  private const val HEADER_LENGTH = 4
  private const val APPROVAL_LENGTH =
      HEADER_LENGTH + 2 + 4 + NONCE_LENGTH + CONTENT_KEY_LENGTH + TAG_BITS / 8 + CHECK_LENGTH
  private val HKDF_SALT = "patrol-guide.activation.v1".toByteArray(Charsets.UTF_8)

  private val ADMIN_MAGIC = "PGAK".toByteArray(Charsets.US_ASCII)
  private const val ADMIN_SALT_LENGTH = 16
  const val ADMIN_KDF_ITERATIONS = 210_000

  private val random = SecureRandom()

  // ---------------------------------------------------------------- 키

  private val curve: ECParameterSpec by lazy {
    val p = AlgorithmParameters.getInstance("EC")
    p.init(ECGenParameterSpec("secp256r1"))
    p.getParameterSpec(ECParameterSpec::class.java)
  }
  private val fieldP: BigInteger by lazy {
    (curve.curve.field as java.security.spec.ECFieldFp).p
  }

  fun generateKeyPair(): KeyPair {
    val g = KeyPairGenerator.getInstance("EC")
    g.initialize(ECGenParameterSpec("secp256r1"), random)
    return g.generateKeyPair()
  }

  /** 공개키를 압축 형식 33바이트로. */
  fun encodePublic(key: ECPublicKey): ByteArray {
    val out = ByteArray(PUBLIC_KEY_LENGTH)
    out[0] = if (key.w.affineY.testBit(0)) 3 else 2
    toFixed(key.w.affineX, 32).copyInto(out, 1)
    return out
  }

  /** 압축 형식 33바이트를 공개키로. 곡선 위의 점이 아니면 DAMAGED. */
  fun decodePublic(bytes: ByteArray): ECPublicKey {
    if (bytes.size != PUBLIC_KEY_LENGTH || (bytes[0].toInt() != 2 && bytes[0].toInt() != 3)) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "public key")
    }
    val x = BigInteger(1, bytes.copyOfRange(1, 33))
    if (x >= fieldP) throw ActivationException(ActivationException.Reason.DAMAGED, "public key")
    val rhs = x.pow(3).add(curve.curve.a.multiply(x)).add(curve.curve.b).mod(fieldP)
    // P-256의 p는 4로 나눈 나머지가 3이라 제곱근을 거듭제곱 한 번으로 구한다.
    var y = rhs.modPow(fieldP.add(BigInteger.ONE).shiftRight(2), fieldP)
    if (y.multiply(y).mod(fieldP) != rhs) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "public key")
    }
    if (y.testBit(0) != (bytes[0].toInt() == 3)) y = fieldP.subtract(y)
    return KeyFactory.getInstance("EC").generatePublic(ECPublicKeySpec(ECPoint(x, y), curve))
        as ECPublicKey
  }

  /** 개인키를 스칼라 32바이트로. 소프트웨어 키에만 쓸 수 있다. */
  fun encodePrivate(key: ECPrivateKey): ByteArray = toFixed(key.s, 32)

  fun decodePrivate(scalar: ByteArray): ECPrivateKey {
    if (scalar.size != 32) throw ActivationException(ActivationException.Reason.DAMAGED, "private key")
    val s = BigInteger(1, scalar)
    if (s.signum() == 0 || s >= curve.order) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "private key")
    }
    return KeyFactory.getInstance("EC").generatePrivate(ECPrivateKeySpec(s, curve)) as ECPrivateKey
  }

  /** 기기 공개키에서 만든 8자리 기기 번호. 예: "A3F9-82C1". */
  fun deviceNumber(devicePublic: ByteArray): String {
    val h = deviceNumberBytes(devicePublic)
    val hex = h.joinToString("") { "%02X".format(it.toInt() and 0xff) }
    return hex.substring(0, 4) + "-" + hex.substring(4, 8)
  }

  private fun deviceNumberBytes(devicePublic: ByteArray): ByteArray =
      sha256(devicePublic).copyOfRange(0, 4)

  // ---------------------------------------------------------------- 활성화 요청

  fun encodeRequest(request: ActivationRequest): ByteArray {
    decodePublic(request.devicePublic)
    val dept = request.dept.trim().toByteArray(Charsets.UTF_8)
    val name = request.name.trim().toByteArray(Charsets.UTF_8)
    if (name.isEmpty()) throw ActivationException(ActivationException.Reason.INVALID_INPUT, "name")
    if (dept.size > MAX_FIELD_BYTES || name.size > MAX_FIELD_BYTES) {
      throw ActivationException(ActivationException.Reason.INVALID_INPUT, "field too long")
    }
    val out = ByteArrayOutputStream()
    out.write(header(TYPE_REQUEST))
    out.write(request.quarter.toBytes())
    out.write(request.devicePublic)
    out.write(dept.size)
    out.write(dept)
    out.write(name.size)
    out.write(name)
    return withCheck(out.toByteArray())
  }

  fun decodeRequest(bytes: ByteArray): ActivationRequest {
    val body = openEnvelope(bytes, TYPE_REQUEST)
    try {
      var i = HEADER_LENGTH
      val quarter = Quarter.fromBytes(body[i], body[i + 1])
      i += 2
      val pub = body.copyOfRange(i, i + PUBLIC_KEY_LENGTH)
      i += PUBLIC_KEY_LENGTH
      decodePublic(pub)
      val deptLen = body[i].toInt() and 0xff
      i += 1
      val dept = String(body, i, deptLen, Charsets.UTF_8)
      i += deptLen
      val nameLen = body[i].toInt() and 0xff
      i += 1
      val name = String(body, i, nameLen, Charsets.UTF_8)
      i += nameLen
      if (i != body.size) throw ActivationException(ActivationException.Reason.DAMAGED, "length")
      return ActivationRequest(quarter, pub, dept, name)
    } catch (e: IndexOutOfBoundsException) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "length")
    }
  }

  // ---------------------------------------------------------------- 활성화 승인

  /**
   * 관리자 앱: 한 기기에 대한 승인을 만든다.
   * 콘텐츠 열쇠를 (관리자 개인키 × 기기 공개키)에서 나온 키로 잠근다.
   */
  fun issueApproval(admin: AdminKey, devicePublic: ByteArray): ByteArray {
    if (admin.contentKey.size != CONTENT_KEY_LENGTH) {
      throw ActivationException(ActivationException.Reason.INVALID_INPUT, "content key")
    }
    val key =
        deriveKey(
            decodePrivate(admin.adminPrivate),
            decodePublic(devicePublic),
            admin.adminPublic,
            devicePublic,
            admin.quarter,
        )
    val head = ByteArrayOutputStream()
    head.write(header(TYPE_APPROVAL))
    head.write(admin.quarter.toBytes())
    head.write(deviceNumberBytes(devicePublic))
    val aad = head.toByteArray()
    val nonce = ByteArray(NONCE_LENGTH).also { random.nextBytes(it) }
    val sealed = gcm(Cipher.ENCRYPT_MODE, key, nonce, aad, admin.contentKey)
    return withCheck(aad + nonce + sealed)
  }

  /**
   * 일반용 앱: 승인을 검증하고 콘텐츠 열쇠를 꺼낸다.
   *
   * @param expectedQuarter 이 apk가 맡는 분기
   * @return 콘텐츠 열쇠 32바이트
   */
  fun openApproval(
      devicePrivate: ECPrivateKey,
      devicePublic: ByteArray,
      adminPublic: ByteArray,
      expectedQuarter: Quarter,
      bytes: ByteArray,
  ): ByteArray {
    val body = openEnvelope(bytes, TYPE_APPROVAL)
    if (body.size != APPROVAL_LENGTH - CHECK_LENGTH) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "length")
    }
    var i = HEADER_LENGTH
    val quarter = Quarter.fromBytes(body[i], body[i + 1])
    i += 2
    if (quarter != expectedQuarter) {
      throw ActivationException(ActivationException.Reason.WRONG_QUARTER, quarter.label)
    }
    val deviceNo = body.copyOfRange(i, i + 4)
    i += 4
    if (!MessageDigest.isEqual(deviceNo, deviceNumberBytes(devicePublic))) {
      throw ActivationException(ActivationException.Reason.WRONG_DEVICE)
    }
    val aad = body.copyOfRange(0, i)
    val nonce = body.copyOfRange(i, i + NONCE_LENGTH)
    i += NONCE_LENGTH
    val sealed = body.copyOfRange(i, body.size)
    val key =
        deriveKey(devicePrivate, decodePublic(adminPublic), adminPublic, devicePublic, quarter)
    try {
      return gcm(Cipher.DECRYPT_MODE, key, nonce, aad, sealed)
    } catch (e: AEADBadTagException) {
      throw ActivationException(ActivationException.Reason.AUTH_FAILED)
    }
  }

  /** 요청인지 승인인지 미리 확인한다. 안내 문구를 고를 때 쓴다. 형식이 아니면 DAMAGED. */
  fun peekType(bytes: ByteArray): Int {
    if (bytes.size < HEADER_LENGTH) throw ActivationException(ActivationException.Reason.TRUNCATED)
    if (bytes[0] != MAGIC0 || bytes[1] != MAGIC1) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "magic")
    }
    return bytes[2].toInt() and 0xff
  }

  private fun deriveKey(
      privateKey: ECPrivateKey,
      peer: ECPublicKey,
      adminPublic: ByteArray,
      devicePublic: ByteArray,
      quarter: Quarter,
  ): ByteArray {
    val ka = KeyAgreement.getInstance("ECDH")
    ka.init(privateKey)
    ka.doPhase(peer, true)
    val shared = ka.generateSecret()
    return hkdf(shared, HKDF_SALT, adminPublic + devicePublic + quarter.toBytes(), 32)
  }

  // ---------------------------------------------------------------- 문자 코드 (예비 수단)

  private const val ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

  /** 바이트를 문자 코드로. 헷갈리는 글자(I, L, O, U)를 뺀 Base32, 5자씩 끊는다. */
  fun toText(bytes: ByteArray): String {
    val sb = StringBuilder()
    var buffer = 0
    var bits = 0
    var count = 0
    fun emit(v: Int) {
      if (count > 0 && count % 5 == 0) sb.append('-')
      sb.append(ALPHABET[v])
      count++
    }
    for (b in bytes) {
      buffer = (buffer shl 8) or (b.toInt() and 0xff)
      bits += 8
      while (bits >= 5) {
        emit((buffer shr (bits - 5)) and 31)
        bits -= 5
      }
    }
    if (bits > 0) emit((buffer shl (5 - bits)) and 31)
    return sb.toString()
  }

  /** 문자 코드를 바이트로. 공백, 줄바꿈, 하이픈, 소문자, O/I/L 혼동을 받아 준다. */
  fun fromText(text: String): ByteArray {
    val out = ByteArrayOutputStream()
    var buffer = 0
    var bits = 0
    for (raw in text) {
      if (raw.isWhitespace() || raw == '-') continue
      val c =
          when (raw.uppercaseChar()) {
            'O' -> '0'
            'I', 'L' -> '1'
            else -> raw.uppercaseChar()
          }
      val v = ALPHABET.indexOf(c)
      if (v < 0) throw ActivationException(ActivationException.Reason.DAMAGED, "character")
      buffer = ((buffer shl 5) or v) and 0xfff
      bits += 5
      if (bits >= 8) {
        out.write((buffer shr (bits - 8)) and 0xff)
        bits -= 8
      }
    }
    return out.toByteArray()
  }

  // ---------------------------------------------------------------- 관리자 키 파일

  /** 분기 빌드 때: 관리자 키를 비밀번호로 잠가 파일 내용으로 만든다. */
  fun sealAdminKey(
      key: AdminKey,
      password: CharArray,
      iterations: Int = ADMIN_KDF_ITERATIONS,
  ): ByteArray {
    if (password.isEmpty()) throw ActivationException(ActivationException.Reason.INVALID_INPUT, "password")
    if (key.adminPrivate.size != 32 ||
        key.adminPublic.size != PUBLIC_KEY_LENGTH ||
        key.contentKey.size != CONTENT_KEY_LENGTH) {
      throw ActivationException(ActivationException.Reason.INVALID_INPUT, "admin key")
    }
    val salt = ByteArray(ADMIN_SALT_LENGTH).also { random.nextBytes(it) }
    val head = ByteArrayOutputStream()
    head.write(ADMIN_MAGIC)
    head.write(FORMAT_VERSION)
    head.write(key.quarter.toBytes())
    head.write(salt)
    head.write(intBytes(iterations))
    val aad = head.toByteArray()
    val nonce = ByteArray(NONCE_LENGTH).also { random.nextBytes(it) }
    val sealed =
        gcm(
            Cipher.ENCRYPT_MODE,
            pbkdf2(password, salt, iterations),
            nonce,
            aad,
            key.adminPrivate + key.adminPublic + key.contentKey,
        )
    return aad + nonce + sealed
  }

  /** 관리자 앱: 관리자 키 파일을 연다. 비밀번호가 틀리면 BAD_PASSWORD. */
  fun openAdminKey(file: ByteArray, password: CharArray): AdminKey {
    val headLength = ADMIN_MAGIC.size + 1 + 2 + ADMIN_SALT_LENGTH + 4
    val plainLength = 32 + PUBLIC_KEY_LENGTH + CONTENT_KEY_LENGTH
    if (file.size < ADMIN_MAGIC.size + 1 ||
        !file.copyOfRange(0, ADMIN_MAGIC.size).contentEquals(ADMIN_MAGIC)) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "not an admin key file")
    }
    if ((file[ADMIN_MAGIC.size].toInt() and 0xff) != FORMAT_VERSION) {
      throw ActivationException(ActivationException.Reason.UNSUPPORTED_VERSION)
    }
    if (file.size != headLength + NONCE_LENGTH + plainLength + TAG_BITS / 8) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "length")
    }
    var i = ADMIN_MAGIC.size + 1
    val quarter = Quarter.fromBytes(file[i], file[i + 1])
    i += 2
    val salt = file.copyOfRange(i, i + ADMIN_SALT_LENGTH)
    i += ADMIN_SALT_LENGTH
    val iterations = intFrom(file, i)
    i += 4
    if (iterations !in 1..10_000_000) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "iterations")
    }
    val aad = file.copyOfRange(0, i)
    val nonce = file.copyOfRange(i, i + NONCE_LENGTH)
    i += NONCE_LENGTH
    val plain =
        try {
          gcm(Cipher.DECRYPT_MODE, pbkdf2(password, salt, iterations), nonce, aad, file.copyOfRange(i, file.size))
        } catch (e: AEADBadTagException) {
          throw ActivationException(ActivationException.Reason.BAD_PASSWORD)
        }
    return AdminKey(
        quarter,
        plain.copyOfRange(0, 32),
        plain.copyOfRange(32, 32 + PUBLIC_KEY_LENGTH),
        plain.copyOfRange(32 + PUBLIC_KEY_LENGTH, plainLength),
    )
  }

  // ---------------------------------------------------------------- 공통

  private fun header(type: Int): ByteArray =
      byteArrayOf(MAGIC0, MAGIC1, type.toByte(), FORMAT_VERSION.toByte())

  private fun withCheck(body: ByteArray): ByteArray = body + sha256(body).copyOfRange(0, CHECK_LENGTH)

  /** 머리말과 검사값을 확인하고 검사값을 뗀 본문을 돌려준다. */
  private fun openEnvelope(bytes: ByteArray, expectedType: Int): ByteArray {
    val type = peekType(bytes)
    if (type != TYPE_REQUEST && type != TYPE_APPROVAL) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "type")
    }
    if (type != expectedType) throw ActivationException(ActivationException.Reason.WRONG_TYPE)
    if ((bytes[3].toInt() and 0xff) != FORMAT_VERSION) {
      throw ActivationException(ActivationException.Reason.UNSUPPORTED_VERSION)
    }
    if (type == TYPE_APPROVAL && bytes.size < APPROVAL_LENGTH) {
      throw ActivationException(ActivationException.Reason.TRUNCATED)
    }
    if (bytes.size < HEADER_LENGTH + CHECK_LENGTH) {
      throw ActivationException(ActivationException.Reason.TRUNCATED)
    }
    val body = bytes.copyOfRange(0, bytes.size - CHECK_LENGTH)
    val check = bytes.copyOfRange(bytes.size - CHECK_LENGTH, bytes.size)
    if (!MessageDigest.isEqual(check, sha256(body).copyOfRange(0, CHECK_LENGTH))) {
      throw ActivationException(ActivationException.Reason.DAMAGED, "check")
    }
    return body
  }

  internal fun gcm(mode: Int, key: ByteArray, nonce: ByteArray, aad: ByteArray, input: ByteArray): ByteArray {
    val c = Cipher.getInstance("AES/GCM/NoPadding")
    c.init(mode, SecretKeySpec(key, "AES"), GCMParameterSpec(TAG_BITS, nonce))
    c.updateAAD(aad)
    return c.doFinal(input)
  }

  /** HKDF-SHA256 (RFC 5869). */
  internal fun hkdf(ikm: ByteArray, salt: ByteArray, info: ByteArray, length: Int): ByteArray {
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(SecretKeySpec(if (salt.isEmpty()) ByteArray(32) else salt, "HmacSHA256"))
    val prk = mac.doFinal(ikm)
    val out = ByteArrayOutputStream()
    var t = ByteArray(0)
    var counter = 1
    while (out.size() < length) {
      mac.init(SecretKeySpec(prk, "HmacSHA256"))
      mac.update(t)
      mac.update(info)
      mac.update(counter.toByte())
      t = mac.doFinal()
      out.write(t)
      counter++
    }
    return out.toByteArray().copyOfRange(0, length)
  }

  internal fun pbkdf2(password: CharArray, salt: ByteArray, iterations: Int): ByteArray {
    val spec = PBEKeySpec(password, salt, iterations, 256)
    try {
      return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
    } finally {
      spec.clearPassword()
    }
  }

  private fun sha256(data: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(data)

  private fun toFixed(v: BigInteger, length: Int): ByteArray {
    val raw = v.toByteArray()
    val out = ByteArray(length)
    val start = if (raw.size > length) raw.size - length else 0
    raw.copyInto(out, length - (raw.size - start), start, raw.size)
    return out
  }

  private fun intBytes(v: Int): ByteArray =
      byteArrayOf((v ushr 24).toByte(), (v ushr 16).toByte(), (v ushr 8).toByte(), v.toByte())

  private fun intFrom(b: ByteArray, at: Int): Int =
      ((b[at].toInt() and 0xff) shl 24) or
          ((b[at + 1].toInt() and 0xff) shl 16) or
          ((b[at + 2].toInt() and 0xff) shl 8) or
          (b[at + 3].toInt() and 0xff)
}
