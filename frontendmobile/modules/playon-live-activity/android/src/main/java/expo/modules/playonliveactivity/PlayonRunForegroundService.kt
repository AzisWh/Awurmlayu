package expo.modules.playonliveactivity

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

class PlayonRunForegroundService : Service() {

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action
    if (action == ACTION_STOP) {
      isRunning = false
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        stopForeground(STOP_FOREGROUND_REMOVE)
      } else {
        @Suppress("DEPRECATION")
        stopForeground(true)
      }
      stopSelf()
      return START_NOT_STICKY
    }

    ensureNotificationChannel()

    val runMode = intent?.getStringExtra(EXTRA_RUN_MODE) ?: "classic"
    val rankedTier = intent?.getStringExtra(EXTRA_RANKED_TIER)
    val distanceMeters = intent?.getDoubleExtra(EXTRA_DISTANCE_METERS, 0.0) ?: 0.0
    val paceFormatted = intent?.getStringExtra(EXTRA_PACE_FORMATTED) ?: "--:--"
    val elapsedSeconds = intent?.getIntExtra(EXTRA_ELAPSED_SECONDS, 0) ?: 0
    val timerStartEpochMs = intent?.getLongExtra(EXTRA_TIMER_START_EPOCH_MS, System.currentTimeMillis())
      ?: System.currentTimeMillis()
    val isPaused = intent?.getBooleanExtra(EXTRA_IS_PAUSED, false) ?: false
    val targetDistanceMeters = intent?.getDoubleExtra(EXTRA_TARGET_DISTANCE_METERS, -1.0) ?: -1.0

    val notification = buildNotification(
      runMode = runMode,
      rankedTier = rankedTier,
      distanceMeters = distanceMeters,
      paceFormatted = paceFormatted,
      elapsedSeconds = elapsedSeconds,
      timerStartEpochMs = timerStartEpochMs,
      isPaused = isPaused,
      targetDistanceMeters = targetDistanceMeters
    )

    if (!isRunning) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(
          NOTIFICATION_ID,
          notification,
          ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
        )
      } else {
        startForeground(NOTIFICATION_ID, notification)
      }
      isRunning = true
    } else {
      val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.notify(NOTIFICATION_ID, notification)
    }

    return START_STICKY
  }

  override fun onDestroy() {
    isRunning = false
    super.onDestroy()
  }

  private fun ensureNotificationChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return

    val channel = NotificationChannel(
      CHANNEL_ID,
      "Active Run Tracking",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Shows live distance, pace, and elapsed time while recording a PlayOn run."
      setShowBadge(false)
      setSound(null, null)
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(channel)
  }

  private fun buildNotification(
    runMode: String,
    rankedTier: String?,
    distanceMeters: Double,
    paceFormatted: String,
    elapsedSeconds: Int,
    timerStartEpochMs: Long,
    isPaused: Boolean,
    targetDistanceMeters: Double
  ): Notification {
    val distanceKm = max(0.0, distanceMeters / 1000.0)
    val distanceText = String.format(Locale.US, "%.2f km", distanceKm)
    val title = if (isPaused) {
      "$distanceText · PAUSED"
    } else {
      "$distanceText · $paceFormatted"
    }

    val isRanked = runMode.equals("ranked", ignoreCase = true)
    val progressPct = if (isRanked && targetDistanceMeters > 0.0) {
      min(100, max(0, ((distanceMeters / targetDistanceMeters) * 100.0).roundToInt()))
    } else {
      null
    }

    val modeLabel = if (isRanked) {
      val tierName = formatTierName(rankedTier)
      if (progressPct != null) "Ranked · $tierName ($progressPct%)" else "Ranked · $tierName"
    } else {
      "Classic Run"
    }

    val subtitle = if (isPaused) {
      "$modeLabel · ${formatDuration(elapsedSeconds)} · PAUSED"
    } else {
      "$modeLabel · RUNNING"
    }

    // Body tap -> deep-link straight back into RecordRunScreen
    val openRunIntent = Intent(Intent.ACTION_VIEW, Uri.parse("playon://record-run")).apply {
      setPackage(packageName)
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val openRunPendingIntent = PendingIntent.getActivity(
      this,
      REQ_OPEN_RUN,
      openRunIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    // Pause / Resume -> background BroadcastReceiver (does NOT open Activity)
    val togglePauseIntent = Intent(this, PlayonRunActionReceiver::class.java).apply {
      action = PlayonRunActionReceiver.ACTION_TOGGLE_PAUSE
    }
    val togglePausePendingIntent = PendingIntent.getBroadcast(
      this,
      REQ_TOGGLE_PAUSE,
      togglePauseIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    // Finish -> opens PlayOn directly into RecordRunScreen Finish & Save confirmation modal
    val finishIntent = Intent(Intent.ACTION_VIEW, Uri.parse("playon://record-run?action=finish")).apply {
      setPackage(packageName)
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val finishPendingIntent = PendingIntent.getActivity(
      this,
      REQ_FINISH_RUN,
      finishIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val smallIcon = if (applicationInfo.icon != 0) applicationInfo.icon else android.R.drawable.ic_media_play

    val builder = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(smallIcon)
      .setColor(Color.parseColor("#FF5A1F"))
      .setContentTitle(title)
      .setContentText(subtitle)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setContentIntent(openRunPendingIntent)
      .addAction(
        0,
        if (isPaused) "Resume" else "Pause",
        togglePausePendingIntent
      )
      .addAction(
        0,
        "Finish",
        finishPendingIntent
      )

    if (!isPaused && timerStartEpochMs > 0L) {
      builder
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setWhen(timerStartEpochMs)
    } else {
      builder
        .setShowWhen(false)
        .setUsesChronometer(false)
    }

    if (progressPct != null) {
      builder.setProgress(100, progressPct, false)
    }

    // Android 16+ (API 36+) Live Updates status-bar pill support (graceful no-op on Android 10-15)
    if (Build.VERSION.SDK_INT >= 36) {
      val shortPill = if (isPaused) {
        String.format(Locale.US, "%.1fkm · PAUSED", distanceKm)
      } else {
        val compactPace = paceFormatted.replace("/km", "").trim()
        String.format(Locale.US, "%.2fkm · %s", distanceKm, compactPace)
      }
      builder.extras.putBoolean("android.requestPromotedOngoing", true)
      builder.extras.putString("android.shortCriticalText", shortPill)
    }

    return builder.build()
  }

  private fun formatTierName(raw: String?): String = when (raw?.lowercase(Locale.US)) {
    "beginner" -> "Beginner"
    "medium" -> "Medium"
    "hard" -> "Hard"
    "pace_willi" -> "Pace Willi"
    else -> "Ranked"
  }

  private fun formatDuration(totalSeconds: Int): String {
    val safe = max(0, totalSeconds)
    val h = safe / 3600
    val m = (safe % 3600) / 60
    val s = safe % 60
    return if (h > 0) {
      String.format(Locale.US, "%d:%02d:%02d", h, m, s)
    } else {
      String.format(Locale.US, "%02d:%02d", m, s)
    }
  }

  companion object {
    const val CHANNEL_ID = "playon_live_run_channel"
    const val NOTIFICATION_ID = 41088
    const val ACTION_START_OR_UPDATE = "expo.modules.playonliveactivity.START_OR_UPDATE"
    const val ACTION_STOP = "expo.modules.playonliveactivity.STOP"

    const val EXTRA_RUN_MODE = "runMode"
    const val EXTRA_RANKED_TIER = "rankedTier"
    const val EXTRA_DISTANCE_METERS = "distanceMeters"
    const val EXTRA_PACE_FORMATTED = "paceFormatted"
    const val EXTRA_ELAPSED_SECONDS = "elapsedSeconds"
    const val EXTRA_TIMER_START_EPOCH_MS = "timerStartEpochMs"
    const val EXTRA_IS_PAUSED = "isPaused"
    const val EXTRA_TARGET_DISTANCE_METERS = "targetDistanceMeters"

    private const val REQ_OPEN_RUN = 7101
    private const val REQ_TOGGLE_PAUSE = 7102
    private const val REQ_FINISH_RUN = 7103

    @Volatile
    var isRunning: Boolean = false
  }
}
