// Simulated media clock and permission. No audio device, recording or generated sound.
import { useSyncExternalStore } from 'react';

let permissionCalls = 0;
let status = { playing: false, didJustFinish: false, currentTime: 0, duration: 1.5 };
const subscribers = new Set<() => void>();
function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}
function setPlayback(playing: boolean) {
  status = { ...status, playing };
  subscribers.forEach(listener => listener());
}
const player = {
  get playing() { return status.playing; },
  play: () => setPlayback(true),
  pause: () => setPlayback(false),
  replace: (_uri: string) => {},
  seekTo: async (_seconds: number) => {},
};
const recorder = {
  uri: 'blob:fixture',
  getStatus: () => ({ durationMillis: 1500 }),
  prepareToRecordAsync: async () => {},
  record: () => {},
  stop: async () => {},
};
export const RecordingPresets = { HIGH_QUALITY: { web: {} } };
export const AudioModule = {
  requestRecordingPermissionsAsync: async () => ({ granted: ++permissionCalls > 1 }),
};
export const setAudioModeAsync = async (_options: unknown) => {};
export const useAudioPlayer = (_uri: unknown) => player;
export const useAudioPlayerStatus = (_player: unknown) => useSyncExternalStore(subscribe, () => status);
export const useAudioRecorder = (_options: unknown) => recorder;
export const useAudioRecorderState = (_recorder: unknown, _interval: number) => recorder.getStatus();
