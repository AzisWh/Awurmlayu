package expo.modules.playonliveactivity

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Handles Pause / Resume taps from the ongoing Android run notification
 * strictly in the background without bringing the Activity to the foreground.
 */
class PlayonRunActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (intent?.action == ACTION_TOGGLE_PAUSE) {
      PlayonLiveActivityModule.dispatchAction("toggle_pause")
    }
  }

  companion object {
    const val ACTION_TOGGLE_PAUSE = "expo.modules.playonliveactivity.ACTION_TOGGLE_PAUSE"
  }
}
