package com.patrolguide.admin

import android.content.res.AssetManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import java.io.ByteArrayOutputStream

/** 발급 대장을 A4 세로 PDF로. 안드로이드 기본 기능(PdfDocument)만 쓴다. */
object LedgerPdf {
  // A4, 단위는 1/72인치
  private const val WIDTH = 595
  private const val HEIGHT = 842
  private const val MARGIN = 36f
  private const val TABLE_TOP = 96f
  private const val ROW = 22f
  private const val BOTTOM = HEIGHT - 48f
  private val COLUMNS = floatArrayOf(32f, 92f, 72f, 136f, 92f, 63f, 36f)

  /** 한 쪽에 들어가는 줄 수 (제목 줄 빼고) */
  private val perPage = ((BOTTOM - TABLE_TOP) / ROW).toInt() - 1

  fun render(assets: AssetManager, rows: List<LedgerRow>, scope: String, madeAt: String): ByteArray {
    val regular = Typeface.createFromAsset(assets, "fonts/PretendardGOV-Regular.otf")
    val bold = Typeface.createFromAsset(assets, "fonts/PretendardGOV-Bold.otf")
    val title = paint(bold, 16f, TEXT)
    val small = paint(regular, 9f, SUBTLE)
    val head = paint(bold, 9f, TEXT)
    val body = paint(regular, 9f, TEXT)
    val line = Paint().apply {
      color = BORDER
      strokeWidth = 0.7f
    }

    val pages = rows.chunked(perPage).ifEmpty { listOf(emptyList()) }
    val document = PdfDocument()
    try {
      pages.forEachIndexed { index, part ->
        val page =
            document.startPage(PdfDocument.PageInfo.Builder(WIDTH, HEIGHT, index + 1).create())
        val canvas = page.canvas
        canvas.drawText("매뉴얼 활성화 키 발급 대장", MARGIN, 56f, title)
        canvas.drawText("$scope · ${rows.size}건 · 작성 $madeAt", MARGIN, 76f, small)
        canvas.drawLine(MARGIN, TABLE_TOP, WIDTH - MARGIN, TABLE_TOP, line)
        drawRow(canvas, TABLE_TOP, LedgerTable.HEADER, head, line)
        part.forEachIndexed { i, row ->
          drawRow(canvas, TABLE_TOP + ROW * (i + 1), LedgerTable.cells(row), body, line)
        }
        val number = "${index + 1} / ${pages.size}"
        canvas.drawText(number, (WIDTH - small.measureText(number)) / 2, HEIGHT - 28f, small)
        document.finishPage(page)
      }
      return ByteArrayOutputStream().also(document::writeTo).toByteArray()
    } finally {
      document.close()
    }
  }

  private fun drawRow(canvas: Canvas, top: Float, cells: List<String>, paint: Paint, line: Paint) {
    var x = MARGIN
    cells.forEachIndexed { i, text ->
      canvas.drawText(fit(text, paint, COLUMNS[i] - 6f), x, top + ROW / 2 + 3.2f, paint)
      x += COLUMNS[i]
    }
    canvas.drawLine(MARGIN, top + ROW, WIDTH - MARGIN, top + ROW, line)
  }

  /** 칸보다 길면 뒤를 줄인다. */
  private fun fit(text: String, paint: Paint, width: Float): String {
    if (paint.measureText(text) <= width) return text
    val count = paint.breakText(text, true, width - paint.measureText("…"), null)
    return text.take(count) + "…"
  }

  private fun paint(face: Typeface, size: Float, argb: Int) =
      Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
        typeface = face
        textSize = size
        color = argb
      }

  private val TEXT = Color.parseColor("#1E2124")
  private val SUBTLE = Color.parseColor("#464C53")
  private val BORDER = Color.parseColor("#CDD1D5")
}
