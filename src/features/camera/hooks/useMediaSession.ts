// Milestone 4 — Media Session API integration for the recording state.
import { useEffect } from "react";

type Args = {
  recording: boolean;
  paused: boolean;
  onPauseToggle: () => void;
  onStop: () => void;
  title?: string;
};

export function useMediaSession({ recording, paused, onPauseToggle, onStop, title = "CineAI Camera" }: Args) {
  useEffect(() => {
    const ms = (navigator as unknown as { mediaSession?: MediaSession }).mediaSession;
    if (!ms) return;
    try {
      ms.metadata = new MediaMetadata({ title, artist: "CineAI Camera Pro", album: recording ? "REC" : "Idle" });
      ms.playbackState = recording ? (paused ? "paused" : "playing") : "none";
      ms.setActionHandler("play", () => { if (recording && paused) onPauseToggle(); });
      ms.setActionHandler("pause", () => { if (recording && !paused) onPauseToggle(); });
      ms.setActionHandler("stop", () => { if (recording) onStop(); });
    } catch { /* unsupported */ }
    return () => {
      try {
        ms.setActionHandler("play", null);
        ms.setActionHandler("pause", null);
        ms.setActionHandler("stop", null);
      } catch { /* noop */ }
    };
  }, [recording, paused, onPauseToggle, onStop, title]);
}
