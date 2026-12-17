package com.patrolguide

import android.os.Bundle
import android.view.WindowManager
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory
import com.zoontek.rnbootsplash.RNBootSplash

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    // react-native-screens: avoid crashing when Android recreates the activity
    // (e.g. system font size change) and tries to restore screen fragments.
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    // Show the splash screen (police emblem) until JS calls BootSplash.hide()
    RNBootSplash.init(this, R.style.BootTheme)
    super.onCreate(savedInstanceState)
    // 출시용에서만 화면 캡처와 녹화를 막습니다. React Native의 Modal 창도 이 설정을 따라갑니다.
    if (!BuildConfig.DEBUG) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = AppEdition.MAIN_COMPONENT

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
