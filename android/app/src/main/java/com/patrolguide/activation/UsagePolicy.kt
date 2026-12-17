package com.patrolguide.activation

import java.time.Instant
import java.time.ZoneId
import java.time.temporal.ChronoUnit

/** 앱을 열어도 되는지에 대한 판정. JS에는 이름 그대로 넘긴다. */
enum class UsageState {
  ACTIVE,
  NOT_ACTIVATED,
  /** 분기 말일 24시(한국 시간)가 지남. */
  EXPIRED,
  /** 휴대폰 시계가 마지막으로 본 시각보다 하루 이상 앞섬. */
  CLOCK_BACK,
}

/** 만료와 시계 되돌림 판정 (docs/07-activation.md 4-5). 안드로이드 API에 의존하지 않는다. */
object UsagePolicy {
  /** 이만큼까지는 시계가 뒤로 가도 넘어간다. 시각 자동 보정과 시간대 변경을 막지 않기 위한 여유. */
  const val CLOCK_TOLERANCE_MS = 24L * 60 * 60 * 1000

  private val SEOUL: ZoneId = ZoneId.of("Asia/Seoul")

  /**
   * @param quarter 이 apk가 맡는 분기
   * @param activated 이 분기의 콘텐츠 열쇠를 보관하고 있는지
   * @param lastSeen 지금까지 본 가장 늦은 시각. 처음이면 0
   */
  fun evaluate(quarter: Quarter, activated: Boolean, now: Long, lastSeen: Long): UsageState {
    val expiresAt = quarter.expiresAtEpochMillis()
    return when {
      now >= expiresAt -> UsageState.EXPIRED
      lastSeen - now >= CLOCK_TOLERANCE_MS -> UsageState.CLOCK_BACK
      // 만료를 이미 본 뒤에 시계를 조금 되돌린 경우
      lastSeen >= expiresAt -> UsageState.EXPIRED
      activated -> UsageState.ACTIVE
      else -> UsageState.NOT_ACTIVATED
    }
  }

  /** 만료일까지 남은 날 수. 만료일 당일은 0, 지났으면 음수. */
  fun daysLeft(quarter: Quarter, now: Long): Int {
    val today = Instant.ofEpochMilli(now).atZone(SEOUL).toLocalDate()
    return ChronoUnit.DAYS.between(today, quarter.lastDay()).toInt()
  }
}
