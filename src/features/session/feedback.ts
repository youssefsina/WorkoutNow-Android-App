// Timer feedback for the workout player and the cardio runner: short beeps (expo-audio) and vibration (React Native's Vibration API).
// Everything fails silently: no sound on web or when audio is unavailable, no vibration on
// devices without a motor. Beeps mix with the user's music instead of pausing it.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { Platform, Vibration } from "react-native";

let tick: AudioPlayer | null = null;
let done: AudioPlayer | null = null;
let ready = false;

function players() {
  if (!ready) {
    ready = true;
    try {
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }).catch(() => {});
      tick = createAudioPlayer(require("../../../assets/sounds/tick.wav"));
      done = createAudioPlayer(require("../../../assets/sounds/done.wav"));
    } catch {
      tick = done = null;
    }
  }
  return { tick, done };
}

function play(p: AudioPlayer | null) {
  if (!p) return;
  try {
    p.seekTo(0);
    p.play();
  } catch {
    // ignore: audio unavailable
  }
}

export const feedback = {
  /** Countdown tick for the last seconds of rest. */
  tick() {
    play(players().tick);
  },
  /** Rest is over. */
  restOver() {
    play(players().done);
    if (Platform.OS !== "web") Vibration.vibrate(Platform.OS === "android" ? [0, 120, 60, 120] : 400);
  },
  /** A cardio block starts. */
  phase() {
    play(players().done);
    if (Platform.OS !== "web") Vibration.vibrate(Platform.OS === "android" ? 150 : 400);
  },
  /** Light confirmation when a set is ticked. */
  setDone() {
    if (Platform.OS === "android") Vibration.vibrate(15);
  },
};
