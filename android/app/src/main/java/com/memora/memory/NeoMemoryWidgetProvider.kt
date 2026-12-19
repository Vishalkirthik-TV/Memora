package com.memora.memory

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

/**
 * Home-screen widget with the three actions that matter most:
 * capture a note, create a reminder, and open Guide Me Home.
 */
class NeoMemoryWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    for (appWidgetId in appWidgetIds) {
      appWidgetManager.updateAppWidget(appWidgetId, buildViews(context))
    }
  }

  private fun buildViews(context: Context): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.neomemory_widget)
    views.setOnClickPendingIntent(R.id.widget_root, openApp(context, null, 0))
    views.setOnClickPendingIntent(R.id.widget_speak, openApp(context, "memora://capture/start", 1))
    views.setOnClickPendingIntent(R.id.widget_remind, openApp(context, "memora://reminder", 2))
    views.setOnClickPendingIntent(R.id.widget_guide, openApp(context, "memora://compass", 3))
    return views
  }

  private fun openApp(context: Context, uri: String?, requestCode: Int): PendingIntent {
    val intent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
      if (uri != null) {
        action = Intent.ACTION_VIEW
        data = Uri.parse(uri)
      }
    }
    return PendingIntent.getActivity(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }
}
