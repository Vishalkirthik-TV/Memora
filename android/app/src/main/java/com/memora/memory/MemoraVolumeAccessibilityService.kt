package com.memora.memory

import android.accessibilityservice.AccessibilityService
import android.app.ActivityManager
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import android.view.accessibility.AccessibilityEvent

class MemoraVolumeAccessibilityService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private var foregroundPackage: String? = null
  private var lastVolumeUpAt = 0L
  private var capturing = false
  private var suppressVolumeDownRelease = false
  private var suppressVolumeUpRelease = false
  private var homePackage: String? = null

  private val captureTimeout = Runnable { finishCapture(false) }

  override fun onServiceConnected() {
    super.onServiceConnected()
    homePackage = packageManager.resolveActivity(
      Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0
    )?.activityInfo?.packageName
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    val eventPackage = event?.packageName?.toString() ?: return
    if (eventPackage == "com.android.systemui" || eventPackage == "android" ||
      eventPackage == packageName) return

    foregroundPackage = eventPackage
  }

  override fun onInterrupt() {}

  override fun onKeyEvent(event: KeyEvent): Boolean {
    val isVolumeUp = event.keyCode == KeyEvent.KEYCODE_VOLUME_UP
    val isVolumeDown = event.keyCode == KeyEvent.KEYCODE_VOLUME_DOWN
    if (!isVolumeUp && !isVolumeDown) return false

    if (suppressVolumeUpRelease && isVolumeUp && event.action == KeyEvent.ACTION_UP) {
      suppressVolumeUpRelease = false
      return true
    }
    if (suppressVolumeDownRelease && isVolumeDown && event.action == KeyEvent.ACTION_UP) {
      suppressVolumeDownRelease = false
      return true
    }

    if (getSystemService(KeyguardManager::class.java).isKeyguardLocked) {
      lastVolumeUpAt = 0L
      return false
    }

    if (!isMemoraOrHomeOnTop()) {
      lastVolumeUpAt = 0L
      return false
    }

    if (capturing) {
      if (isVolumeDown && event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
        finishCapture(true)
      }
      return true
    }

    if (!isVolumeUp || event.action != KeyEvent.ACTION_DOWN || event.repeatCount != 0) {
      return false
    }

    val now = SystemClock.elapsedRealtime()
    if (lastVolumeUpAt != 0L && now - lastVolumeUpAt <= DOUBLE_PRESS_MS) {
      lastVolumeUpAt = 0L
      capturing = true
      handler.postDelayed(captureTimeout, MAX_CAPTURE_MS)
      launchCapture("start")
      return true
    }
    lastVolumeUpAt = now
    return false
  }

  private fun hasMemoraTask(): Boolean =
    (getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).appTasks
      .any { it.taskInfo.baseActivity?.packageName == packageName }

  private fun isMemoraOrHomeOnTop(): Boolean {
    val activePackage = foregroundPackage ?: rootInActiveWindow?.packageName?.toString()
    return hasMemoraTask() && (activePackage == packageName || activePackage == homePackage)
  }

  private fun finishCapture(fromVolumeDown: Boolean) {
    if (!capturing) return
    capturing = false
    handler.removeCallbacks(captureTimeout)
    if (fromVolumeDown) suppressVolumeDownRelease = true
    launchCapture("stop")
  }

  private fun launchCapture(action: String) {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("memora://capture/" + action)).apply {
      setClassName(packageName, packageName + ".MainActivity")
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    try {
      startActivity(intent)
    } catch (error: SecurityException) {
      if (action == "start") {
        capturing = false
        handler.removeCallbacks(captureTimeout)
      }
      Log.e(TAG, "Could not open Memora capture", error)
    } catch (error: android.content.ActivityNotFoundException) {
      if (action == "start") {
        capturing = false
        handler.removeCallbacks(captureTimeout)
      }
      Log.e(TAG, "Could not open Memora capture", error)
    }
  }

  override fun onDestroy() {
    handler.removeCallbacks(captureTimeout)
    super.onDestroy()
  }

  private companion object {
    const val TAG = "MemoraVolumeShortcut"
    const val DOUBLE_PRESS_MS = 500L
    const val MAX_CAPTURE_MS = 105_000L
  }
}
