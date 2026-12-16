package com.patrolguide.activation

import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import com.google.zxing.qrcode.encoder.Encoder

/** 바이트를 담은 QR의 칸 배열. 안드로이드 API에 의존하지 않아 단위 테스트로 검증한다. */
class QrCode private constructor(val size: Int, private val dark: BooleanArray) {
  fun isDark(x: Int, y: Int): Boolean = dark[y * size + x]

  companion object {
    /** 오류 보정 M. 읽을 때는 ZXing 결과의 BYTE_SEGMENTS에서 같은 바이트를 얻는다. */
    fun encode(bytes: ByteArray): QrCode {
      // ISO-8859-1은 바이트와 글자가 1:1이라 ZXing의 바이트 모드로 값이 그대로 들어간다.
      val matrix =
          Encoder.encode(String(bytes, Charsets.ISO_8859_1), ErrorCorrectionLevel.M).matrix
      val n = matrix.width
      return QrCode(n, BooleanArray(n * n) { matrix.get(it % n, it / n).toInt() == 1 })
    }
  }
}
