package com.patrolguide.activation

import android.content.Context
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter

/** 사용 신청 QR과 활성화 키 QR 이미지를 만들어 갤러리에 저장한다. */
object ActivationImages {
  private val SEOUL: ZoneId = ZoneId.of("Asia/Seoul")
  private val SHOWN: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")
  private val IN_FILE_NAME: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss")

  fun saveRequest(context: Context, request: ActivationRequest): GalleryImage {
    val now = ZonedDateTime.now(SEOUL)
    return save(
        context,
        "사용 신청",
        listOf(
            "신청자" to request.name.trim(),
            "기기 번호" to request.deviceNumber,
            "분기" to request.quarter.label,
            "신청 일시" to SHOWN.format(now),
        ),
        ActivationCore.encodeRequest(request),
        "사용신청_${request.deviceNumber}_${IN_FILE_NAME.format(now)}.png",
    )
  }

  fun saveApproval(
      context: Context,
      quarter: Quarter,
      devicePublic: ByteArray,
      recipient: String,
      approval: ByteArray,
  ): GalleryImage {
    val now = ZonedDateTime.now(SEOUL)
    val deviceNumber = ActivationCore.deviceNumber(devicePublic)
    return save(
        context,
        "활성화 키",
        listOf(
            "수신자" to recipient.trim(),
            "기기 번호" to deviceNumber,
            "분기" to "${quarter.label} · ${quarter.lastDay()}까지",
            "발급 일시" to SHOWN.format(now),
        ),
        approval,
        "활성화키_${deviceNumber}_${IN_FILE_NAME.format(now)}.png",
    )
  }

  private fun save(
      context: Context,
      title: String,
      rows: List<Pair<String, String>>,
      payload: ByteArray,
      fileName: String,
  ): GalleryImage {
    val bitmap = QrCard(title, rows, QrCode.encode(payload)).render(context.assets)
    try {
      return Gallery.savePng(context, bitmap, fileName)
    } finally {
      bitmap.recycle()
    }
  }
}
