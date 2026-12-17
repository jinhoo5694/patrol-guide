package com.patrolguide

import com.facebook.react.ReactPackage
import com.patrolguide.activation.PatrolActivationPackage

/** 일반용 앱에만 있는 것. 관리자 앱의 같은 파일은 src/admin 에 있다. */
object AppEdition {
  /** JS에서 등록한 첫 화면의 이름 (index.js) */
  const val MAIN_COMPONENT = "PatrolGuide"
  /** 개발 서버(Metro)에서 불러올 시작 파일 */
  const val JS_ENTRY = "index"

  fun packages(): List<ReactPackage> = listOf(PatrolActivationPackage())
}
