package com.patrolguide.activation

import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.LuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.ResultMetadataType
import com.google.zxing.common.GlobalHistogramBinarizer
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader

/** 그림에서 QR을 찾아 안에 든 바이트를 꺼낸다. 안드로이드 API에 의존하지 않는다. */
object QrReader {
  private val THOROUGH = mapOf(DecodeHintType.TRY_HARDER to true)

  /**
   * @param thorough 사진 한 장을 읽을 때 true. 느리지만 더 꼼꼼히 찾는다.
   * @return QR이 없거나 읽을 수 없으면 null
   */
  fun read(source: LuminanceSource, thorough: Boolean): ByteArray? {
    val binarizers =
        if (thorough) listOf(HybridBinarizer(source), GlobalHistogramBinarizer(source))
        else listOf(HybridBinarizer(source))
    for (binarizer in binarizers) {
      try {
        val result =
            QRCodeReader().decode(BinaryBitmap(binarizer), if (thorough) THOROUGH else null)
        val segments = result.resultMetadata?.get(ResultMetadataType.BYTE_SEGMENTS) as? List<*>
        // 바이트가 아닌 QR(숫자, 주소 등)은 글자를 그대로 넘긴다. 우리 형식이 아니라서 걸러진다.
        return segments?.fold(ByteArray(0)) { acc, s -> acc + s as ByteArray }
            ?: result.text.toByteArray()
      } catch (e: ReaderException) {
        // 다음 방법으로 다시 찾는다.
      }
    }
    return null
  }
}
