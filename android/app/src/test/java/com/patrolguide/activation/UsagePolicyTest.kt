package com.patrolguide.activation

import java.time.OffsetDateTime
import org.junit.Assert.assertEquals
import org.junit.Test

class UsagePolicyTest {
  private val quarter = Quarter(2026, 4)

  private fun at(text: String) = OffsetDateTime.parse(text).toInstant().toEpochMilli()

  private fun state(now: String, lastSeen: String? = null, activated: Boolean = true) =
      UsagePolicy.evaluate(quarter, activated, at(now), lastSeen?.let(::at) ?: 0)

  @Test
  fun needsActivationFirst() {
    assertEquals(UsageState.NOT_ACTIVATED, state("2026-12-16T09:00:00+09:00", activated = false))
    assertEquals(UsageState.ACTIVE, state("2026-12-16T09:00:00+09:00"))
  }

  @Test
  fun expiresAtEndOfLastDayInKorea() {
    assertEquals(UsageState.ACTIVE, state("2026-12-31T23:59:59+09:00"))
    assertEquals(UsageState.EXPIRED, state("2027-01-01T00:00:00+09:00"))
    // 휴대폰 시간대가 달라도 한국 시각으로 판정한다.
    assertEquals(UsageState.EXPIRED, state("2026-12-31T15:00:00Z"))
    assertEquals(UsageState.EXPIRED, state("2027-01-01T00:00:00+09:00", activated = false))
  }

  @Test
  fun locksWhenClockGoesBackADay() {
    val seen = "2026-12-20T09:00:00+09:00"
    assertEquals(UsageState.ACTIVE, state("2026-12-19T09:00:01+09:00", seen))
    assertEquals(UsageState.CLOCK_BACK, state("2026-12-19T09:00:00+09:00", seen))
    assertEquals(UsageState.CLOCK_BACK, state("2026-12-01T09:00:00+09:00", seen, activated = false))
  }

  @Test
  fun staysLockedWhenClockGoesBackAfterExpiry() {
    val seen = "2027-01-01T00:10:00+09:00"
    assertEquals(UsageState.EXPIRED, state("2026-12-31T20:00:00+09:00", seen))
    assertEquals(UsageState.CLOCK_BACK, state("2026-12-25T09:00:00+09:00", seen))
  }

  @Test
  fun countsDaysLeftInKorea() {
    assertEquals(14, UsagePolicy.daysLeft(quarter, at("2026-12-17T00:00:00+09:00")))
    assertEquals(15, UsagePolicy.daysLeft(quarter, at("2026-12-16T23:59:59+09:00")))
    assertEquals(0, UsagePolicy.daysLeft(quarter, at("2026-12-31T23:00:00+09:00")))
    assertEquals(-1, UsagePolicy.daysLeft(quarter, at("2027-01-01T00:00:00+09:00")))
  }
}
