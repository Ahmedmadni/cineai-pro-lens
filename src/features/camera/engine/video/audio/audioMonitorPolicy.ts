/** AudioEngine is a monitor-only graph; recording owns its own audio track.
 * Keep the recording HUD meter even when the optional preview meter is off.
 */
export function shouldMonitorAudio(state: {
  isVideo: boolean;
  micOn: boolean;
  ready: boolean;
  audioMonitor: boolean;
  recording: boolean;
}): boolean {
  return state.isVideo && state.micOn && state.ready && (state.audioMonitor || state.recording);
}
