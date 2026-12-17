package com.patrolguide.admin

import java.io.ByteArrayOutputStream
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/** 내보내기용 표. 안드로이드 API에 의존하지 않는다. PDF는 [LedgerPdf]. */
object LedgerTable {
  val HEADER = listOf("번호", "발급 일시", "분기", "소속", "계급·성명", "기기 번호", "상태")

  private val SHOWN: DateTimeFormatter =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.of("Asia/Seoul"))

  fun time(epochMillis: Long): String = SHOWN.format(Instant.ofEpochMilli(epochMillis))

  fun status(row: LedgerRow): String =
      when {
        row.entry.status == LedgerEntry.Status.EXCLUDED -> "제외"
        row.reissued -> "재발급"
        else -> "발급"
      }

  fun cells(row: LedgerRow): List<String> =
      listOf(
          row.number.toString(),
          time(row.entry.issuedAt),
          row.entry.quarter.label,
          row.entry.dept,
          row.entry.name,
          row.entry.deviceNumber,
          status(row),
      )

  // ---------------------------------------------------------------- CSV

  /** 엑셀이 한글을 알아보도록 맨 앞에 BOM을 붙인다. */
  fun csv(rows: List<LedgerRow>): ByteArray =
      (listOf(HEADER) + rows.map(::cells))
          .joinToString("") { line -> line.joinToString(",", postfix = "\r\n", transform = ::csvCell) }
          .let { ("﻿" + it).toByteArray(Charsets.UTF_8) }

  private fun csvCell(text: String): String {
    // 소속과 이름은 신청자가 적은 값이다. 엑셀이 수식으로 실행하지 않게 막는다.
    val safe = if (text.isNotEmpty() && text[0] in "=+-@\t\r") "'$text" else text
    return if (safe.any { it in ",\"\r\n" }) "\"" + safe.replace("\"", "\"\"") + "\"" else safe
  }

  // ---------------------------------------------------------------- xlsx

  private val WIDTHS = listOf(7, 18, 14, 28, 18, 13, 9)

  /** 시트 하나짜리 xlsx. 필요한 부분만 직접 만들어 라이브러리를 쓰지 않는다. */
  fun xlsx(rows: List<LedgerRow>): ByteArray {
    val sheet = StringBuilder(XML)
    sheet.append("<worksheet xmlns=\"$MAIN\"><sheetViews><sheetView workbookViewId=\"0\">")
    sheet.append("<pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/>")
    sheet.append("</sheetView></sheetViews><cols>")
    WIDTHS.forEachIndexed { i, w ->
      sheet.append("<col min=\"${i + 1}\" max=\"${i + 1}\" width=\"$w\" customWidth=\"1\"/>")
    }
    sheet.append("</cols><sheetData>")
    (listOf(HEADER) + rows.map(::cells)).forEachIndexed { r, line ->
      sheet.append("<row r=\"${r + 1}\">")
      line.forEachIndexed { c, text ->
        val at = "${'A' + c}${r + 1}"
        if (r > 0 && c == 0) {
          sheet.append("<c r=\"$at\"><v>$text</v></c>")
        } else {
          val style = if (r == 0) " s=\"1\"" else ""
          sheet.append("<c r=\"$at\"$style t=\"inlineStr\"><is><t xml:space=\"preserve\">")
          sheet.append(xml(text)).append("</t></is></c>")
        }
      }
      sheet.append("</row>")
    }
    sheet.append("</sheetData></worksheet>")

    val out = ByteArrayOutputStream()
    ZipOutputStream(out).use { zip ->
      fun part(name: String, text: String) {
        zip.putNextEntry(ZipEntry(name))
        zip.write(text.toByteArray(Charsets.UTF_8))
        zip.closeEntry()
      }
      part("[Content_Types].xml", CONTENT_TYPES)
      part("_rels/.rels", ROOT_RELS)
      part("xl/workbook.xml", WORKBOOK)
      part("xl/_rels/workbook.xml.rels", WORKBOOK_RELS)
      part("xl/styles.xml", STYLES)
      part("xl/worksheets/sheet1.xml", sheet.toString())
    }
    return out.toByteArray()
  }

  private fun xml(text: String): String =
      text
          .filter { it >= ' ' && it != '￾' && it != '￿' }
          .replace("&", "&amp;")
          .replace("<", "&lt;")
          .replace(">", "&gt;")

  private const val XML = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n"
  private const val MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
  private const val RELS = "http://schemas.openxmlformats.org/package/2006/relationships"
  private const val OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  private const val TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml"

  private const val CONTENT_TYPES =
      XML +
          "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
          "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
          "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
          "<Override PartName=\"/xl/workbook.xml\" ContentType=\"$TYPE.sheet.main+xml\"/>" +
          "<Override PartName=\"/xl/styles.xml\" ContentType=\"$TYPE.styles+xml\"/>" +
          "<Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"$TYPE.worksheet+xml\"/>" +
          "</Types>"
  private const val ROOT_RELS =
      XML +
          "<Relationships xmlns=\"$RELS\">" +
          "<Relationship Id=\"rId1\" Type=\"$OFFICE/officeDocument\" Target=\"xl/workbook.xml\"/>" +
          "</Relationships>"
  private const val WORKBOOK =
      XML +
          "<workbook xmlns=\"$MAIN\" xmlns:r=\"$OFFICE\"><sheets>" +
          "<sheet name=\"발급 대장\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>"
  private const val WORKBOOK_RELS =
      XML +
          "<Relationships xmlns=\"$RELS\">" +
          "<Relationship Id=\"rId1\" Type=\"$OFFICE/worksheet\" Target=\"worksheets/sheet1.xml\"/>" +
          "<Relationship Id=\"rId2\" Type=\"$OFFICE/styles\" Target=\"styles.xml\"/>" +
          "</Relationships>"
  private const val STYLES =
      XML +
          "<styleSheet xmlns=\"$MAIN\">" +
          "<fonts count=\"2\"><font><sz val=\"11\"/><name val=\"맑은 고딕\"/></font>" +
          "<font><b/><sz val=\"11\"/><name val=\"맑은 고딕\"/></font></fonts>" +
          "<fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill>" +
          "<fill><patternFill patternType=\"gray125\"/></fill></fills>" +
          "<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>" +
          "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>" +
          "<cellXfs count=\"2\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>" +
          "<xf numFmtId=\"0\" fontId=\"1\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\"/></cellXfs>" +
          "</styleSheet>"
}
