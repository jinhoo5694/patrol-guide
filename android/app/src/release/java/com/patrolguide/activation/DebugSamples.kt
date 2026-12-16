package com.patrolguide.activation

import android.content.Context

/** 출시용 빌드에는 시안용 승인 발급을 넣지 않는다. 구현은 src/debug에 있다. */
object DebugSamples {
  @Suppress("UNUSED_PARAMETER")
  fun saveApprovalImage(context: Context, quarter: Quarter, deviceKey: DeviceKey): GalleryImage =
      throw UnsupportedOperationException("debug build only")
}
