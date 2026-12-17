package com.patrolguide.activation

import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.RGBLuminanceSource
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertNull
import org.junit.Test

class QrReaderTest {
  private val device = ActivationCore.generateKeyPair()
  private val devicePublic = ActivationCore.encodePublic(device.public as ECPublicKey)
  private val admin =
      ActivationCore.generateKeyPair().let {
        AdminKey(
            Quarter(2026, 4),
            ActivationCore.encodePrivate(it.private as ECPrivateKey),
            ActivationCore.encodePublic(it.public as ECPublicKey),
            ByteArray(32) { i -> i.toByte() },
        )
      }
  private val approval = ActivationCore.issueApproval(admin, devicePublic)

  /** 넓은 흰 사진의 한쪽에 QR이 놓인 모습 */
  private fun isDark(qr: QrCode, px: Int, py: Int): Boolean {
    val x = Math.floorDiv(px - 300, 5)
    val y = Math.floorDiv(py - 120, 5)
    return x in 0 until qr.size && y in 0 until qr.size && qr.isDark(x, y)
  }

  @Test
  fun findsApprovalInPhotoAndOpensIt() {
    val qr = QrCode.encode(approval)
    val pixels = IntArray(1280 * 720) {
      if (isDark(qr, it % 1280, it / 1280)) 0xff000000.toInt() else 0xffffffff.toInt()
    }
    val read = QrReader.read(RGBLuminanceSource(1280, 720, pixels), thorough = true)!!
    val key =
        ActivationCore.openApproval(
            device.private as ECPrivateKey, devicePublic, admin.adminPublic, admin.quarter, read)
    assertArrayEquals(admin.contentKey, key)
  }

  @Test
  fun findsApprovalInCameraFrameWithPaddedRows() {
    val qr = QrCode.encode(approval)
    val stride = 1344
    val frame = ByteArray(stride * 720) { if (isDark(qr, it % stride, it / stride)) 20 else 120 }
    val source = PlanarYUVLuminanceSource(frame, stride, 720, 0, 0, 1280, 720, false)
    assertArrayEquals(approval, QrReader.read(source, thorough = false))
  }

  @Test
  fun returnsNullWithoutQr() {
    val blank = RGBLuminanceSource(400, 400, IntArray(400 * 400) { 0xffffffff.toInt() })
    assertNull(QrReader.read(blank, thorough = true))
  }
}
