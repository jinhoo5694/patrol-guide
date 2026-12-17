package com.patrolguide.activation

import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import com.google.zxing.RGBLuminanceSource

/** 갤러리에서 고른 사진의 QR을 읽는다. 큰 사진은 줄여서 읽고, 못 찾으면 더 줄여 다시 찾는다. */
object PhotoQr {
  private val SIDES = intArrayOf(2048, 1024)

  /** QR이 없으면 null. 그림을 열 수 없으면 IOException. */
  fun read(context: Context, uri: Uri): ByteArray? {
    for (side in SIDES) {
      val bitmap = load(context, uri, side)
      try {
        val pixels = IntArray(bitmap.width * bitmap.height)
        bitmap.getPixels(pixels, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
        val source = RGBLuminanceSource(bitmap.width, bitmap.height, pixels)
        QrReader.read(source, thorough = true)?.let { return it }
      } finally {
        bitmap.recycle()
      }
    }
    return null
  }

  private fun load(context: Context, uri: Uri, maxSide: Int): Bitmap =
      ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) {
          decoder, info, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        val longest = maxOf(info.size.width, info.size.height)
        if (longest > maxSide) {
          decoder.setTargetSize(
              maxOf(1, info.size.width * maxSide / longest),
              maxOf(1, info.size.height * maxSide / longest),
          )
        }
      }
}
