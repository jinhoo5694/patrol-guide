package com.patrolguide.activation

import android.content.Context

/** 현재 시각. 개발 빌드(src/debug)에서만 날짜를 바꿔 볼 수 있다. */
object AppClock {
  @Suppress("UNUSED_PARAMETER")
  fun now(context: Context): Long = System.currentTimeMillis()
}
