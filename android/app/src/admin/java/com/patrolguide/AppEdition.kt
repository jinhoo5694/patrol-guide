package com.patrolguide

import com.facebook.react.ReactPackage
import com.patrolguide.admin.PatrolAdminPackage

/** 관리자 앱(매뉴얼 키발급기)에만 있는 것. 일반용 앱의 같은 파일은 src/user 에 있다. */
object AppEdition {
  /** JS에서 등록한 첫 화면의 이름 (index.admin.js) */
  const val MAIN_COMPONENT = "PatrolGuideAdmin"
  /** 개발 서버(Metro)에서 불러올 시작 파일 */
  const val JS_ENTRY = "index.admin"

  fun packages(): List<ReactPackage> = listOf(PatrolAdminPackage())
}
