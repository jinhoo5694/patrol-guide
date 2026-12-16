package com.patrolguide.activation

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface

/**
 * QR 둘레에 제목과 기본 정보를 붙인 이미지. 설계는 docs/07-activation.md 4-6.
 * 색은 앱의 토큰(src/theme/tokens.ts)과 같은 값이다.
 */
class QrCard(
    private val title: String,
    /** 항목명과 값. 위에서부터 한 줄씩. */
    private val rows: List<Pair<String, String>>,
    private val qr: QrCode,
) {
  fun render(assets: AssetManager): Bitmap {
    val regular = Typeface.createFromAsset(assets, "fonts/PretendardGOV-Regular.otf")
    val medium = Typeface.createFromAsset(assets, "fonts/PretendardGOV-Medium.otf")
    val bold = Typeface.createFromAsset(assets, "fonts/PretendardGOV-Bold.otf")

    // 칸 크기를 정수로 맞춰야 경계가 번지지 않는다.
    val module = QR_MAX / qr.size
    val qrSize = module * qr.size
    val tableTop = QR_TOP + qrSize + QR_GAP
    val height = tableTop + ROW_HEIGHT * rows.size + BOTTOM_PADDING + FRAME_INSET

    val bitmap = Bitmap.createBitmap(WIDTH, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    canvas.drawColor(Color.WHITE)

    val line = Paint().apply {
      color = BORDER
      style = Paint.Style.STROKE
      strokeWidth = 2f
    }
    val inset = FRAME_INSET.toFloat()
    canvas.drawRect(inset, inset, WIDTH - inset, height - inset, line)

    val center = WIDTH / 2f
    canvas.drawText(title, center, 168f, text(bold, 68f, PRIMARY, Paint.Align.CENTER))
    canvas.drawText(APP_NAME, center, 232f, text(regular, 36f, TEXT_SECONDARY, Paint.Align.CENTER))

    val dark = Paint().apply { color = Color.BLACK }
    val left = (WIDTH - qrSize) / 2
    for (y in 0 until qr.size) {
      for (x in 0 until qr.size) {
        if (!qr.isDark(x, y)) continue
        val px = (left + x * module).toFloat()
        val py = (QR_TOP + y * module).toFloat()
        canvas.drawRect(px, py, px + module, py + module, dark)
      }
    }

    val tableLeft = SIDE_PADDING.toFloat()
    val tableRight = (WIDTH - SIDE_PADDING).toFloat()
    val labelPaint = text(regular, 36f, TEXT_SECONDARY, Paint.Align.LEFT)
    rows.forEachIndexed { i, (label, value) ->
      val top = (tableTop + ROW_HEIGHT * i).toFloat()
      canvas.drawLine(tableLeft, top, tableRight, top, line)
      val baseline = top + ROW_HEIGHT / 2f + 13f
      canvas.drawText(label, tableLeft, baseline, labelPaint)
      val valuePaint = text(medium, 38f, TEXT, Paint.Align.RIGHT)
      // 긴 이름은 항목명과 겹치지 않을 만큼만 줄인다.
      val available = tableRight - tableLeft - labelPaint.measureText(label) - 32f
      val width = valuePaint.measureText(value)
      if (width > available) valuePaint.textSize *= available / width
      canvas.drawText(value, tableRight, baseline, valuePaint)
    }
    return bitmap
  }

  private fun text(face: Typeface, size: Float, argb: Int, align: Paint.Align) =
      Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
        typeface = face
        textSize = size
        color = argb
        textAlign = align
      }

  companion object {
    private const val APP_NAME = "관계성범죄 현장 매뉴얼"

    private const val WIDTH = 1080
    private const val FRAME_INSET = 32
    private const val SIDE_PADDING = 104
    private const val QR_TOP = 312
    private const val QR_MAX = 700
    private const val QR_GAP = 80
    private const val ROW_HEIGHT = 92
    private const val BOTTOM_PADDING = 40

    private val PRIMARY = Color.parseColor("#0054A6")
    private val TEXT = Color.parseColor("#1E2124")
    private val TEXT_SECONDARY = Color.parseColor("#464C53")
    private val BORDER = Color.parseColor("#CDD1D5")
  }
}
