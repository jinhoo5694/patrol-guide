package com.patrolguide.activation

import android.content.Context
import java.io.File
import java.time.OffsetDateTime

/**
 * 개발 빌드의 현재 시각. 만료와 시계 되돌림을 확인할 때 날짜를 바꿔 볼 수 있다.
 *
 *   adb shell "run-as com.patrolguide sh -c 'echo 2026-12-24T09:00:00+09:00 > files/debug-now'"
 *
 * 파일을 지우면 휴대폰 시각으로 돌아온다. 출시용 빌드(src/release)에는 이 기능이 없다.
 */
object AppClock {
  fun now(context: Context): Long {
    val file = File(context.filesDir, "debug-now")
    if (!file.exists()) return System.currentTimeMillis()
    return OffsetDateTime.parse(file.readText().trim()).toInstant().toEpochMilli()
  }
}
