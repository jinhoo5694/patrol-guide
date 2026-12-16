package com.patrolguide.activation

import com.google.zxing.BinaryBitmap
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.ResultMetadataType
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import java.security.interfaces.ECPublicKey
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class QrCodeTest {
  /** 칸마다 6픽셀, 둘레 여백 4칸으로 그린 뒤 ZXing으로 읽는다. */
  private fun read(qr: QrCode): ByteArray {
    val scale = 6
    val side = (qr.size + 8) * scale
    val pixels = IntArray(side * side) {
      val x = it % side / scale - 4
      val y = it / side / scale - 4
      val dark = x in 0 until qr.size && y in 0 until qr.size && qr.isDark(x, y)
      if (dark) 0xff000000.toInt() else 0xffffffff.toInt()
    }
    val bitmap = BinaryBitmap(HybridBinarizer(RGBLuminanceSource(side, side, pixels)))
    val segments =
        QRCodeReader().decode(bitmap).resultMetadata[ResultMetadataType.BYTE_SEGMENTS] as List<*>
    return segments.fold(ByteArray(0)) { acc, s -> acc + s as ByteArray }
  }

  @Test
  fun requestSurvivesQrRoundTrip() {
    val pub = ActivationCore.encodePublic(ActivationCore.generateKeyPair().public as ECPublicKey)
    val bytes =
        ActivationCore.encodeRequest(
            ActivationRequest(Quarter(2026, 4), pub, "경안지구대 순찰5팀", "경위 홍길동"))
    val request = ActivationCore.decodeRequest(read(QrCode.encode(bytes)))
    assertEquals("경안지구대 순찰5팀", request.dept)
    assertEquals("경위 홍길동", request.name)
    assertArrayEquals(pub, request.devicePublic)
  }

  @Test
  fun everyByteValueSurvivesQrRoundTrip() {
    val bytes = ByteArray(256) { it.toByte() }
    assertArrayEquals(bytes, read(QrCode.encode(bytes)))
  }
}
