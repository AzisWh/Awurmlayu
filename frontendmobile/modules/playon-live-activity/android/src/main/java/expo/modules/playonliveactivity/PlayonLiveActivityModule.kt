package expo.modules.playonliveactivity

import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.lang.ref.WeakReference

class LiveRunPayloadRecord : Record {
  @Field var runMode: String = "classic"
  @Field var rankedTier: String? = null
  @Field var distanceMeters: Double = 0.0
  @Field var paceFormatted: String = "--:--"
  @Field var elapsedSeconds: Int = 0
  @Field var timerStartEpochMs: Double = 0.0
  @Field var isPaused: Boolean = false
  @Field var targetDistanceMeters: Double? = null
}

class PlayonLiveActivityModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  @Volatile
  private var hasListeners: Boolean = false

  override fun definition() = ModuleDefinition {
    Name("PlayonLiveActivity")

    Events("onRunActivityAction")

    OnCreate {
      activeInstance = WeakReference(this@PlayonLiveActivityModule)
    }

    OnDestroy {
      if (activeInstance?.get() === this@PlayonLiveActivityModule) {
        activeInstance = null
      }
    }

    OnStartObserving {
      hasListeners = true
      val queued = pendingAction
      if (queued != null) {
        pendingAction = null
        sendEvent("onRunActivityAction", mapOf("action" to queued))
      }
    }

    OnStopObserving {
      hasListeners = false
    }

    Function("consumePendingAction") {
      val queued = pendingAction
      pendingAction = null
      queued
    }

    AsyncFunction("startRunActivity") { payload: LiveRunPayloadRecord ->
      startOrUpdateService(payload, requireRunning = false)
    }

    AsyncFunction("updateRunActivity") { payload: LiveRunPayloadRecord ->
      startOrUpdateService(payload, requireRunning = true)
    }

    AsyncFunction("endRunActivity") {
      val intent = Intent(context, PlayonRunForegroundService::class.java).apply {
        action = PlayonRunForegroundService.ACTION_STOP
      }
      context.stopService(intent)
      PlayonRunForegroundService.isRunning = false
      true
    }

    AsyncFunction("hasActiveRunActivity") {
      PlayonRunForegroundService.isRunning
    }
  }

  private fun startOrUpdateService(payload: LiveRunPayloadRecord, requireRunning: Boolean): Boolean {
    if (requireRunning && !PlayonRunForegroundService.isRunning) {
      return false
    }

    val intent = Intent(context, PlayonRunForegroundService::class.java).apply {
      action = PlayonRunForegroundService.ACTION_START_OR_UPDATE
      putExtra(PlayonRunForegroundService.EXTRA_RUN_MODE, payload.runMode)
      putExtra(PlayonRunForegroundService.EXTRA_RANKED_TIER, payload.rankedTier)
      putExtra(PlayonRunForegroundService.EXTRA_DISTANCE_METERS, payload.distanceMeters)
      putExtra(PlayonRunForegroundService.EXTRA_PACE_FORMATTED, payload.paceFormatted)
      putExtra(PlayonRunForegroundService.EXTRA_ELAPSED_SECONDS, payload.elapsedSeconds)
      putExtra(
        PlayonRunForegroundService.EXTRA_TIMER_START_EPOCH_MS,
        payload.timerStartEpochMs.toLong()
      )
      putExtra(PlayonRunForegroundService.EXTRA_IS_PAUSED, payload.isPaused)
      putExtra(
        PlayonRunForegroundService.EXTRA_TARGET_DISTANCE_METERS,
        payload.targetDistanceMeters ?: -1.0
      )
    }

    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !PlayonRunForegroundService.isRunning) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
      true
    } catch (_: Exception) {
      false
    }
  }

  internal fun emitAction(action: String) {
    if (hasListeners) {
      sendEvent("onRunActivityAction", mapOf("action" to action))
    } else {
      pendingAction = action
    }
  }

  companion object {
    @Volatile
    private var activeInstance: WeakReference<PlayonLiveActivityModule>? = null

    @Volatile
    private var pendingAction: String? = null

    fun dispatchAction(action: String) {
      val module = activeInstance?.get()
      if (module != null) {
        module.emitAction(action)
      } else {
        pendingAction = action
      }
    }
  }
}
