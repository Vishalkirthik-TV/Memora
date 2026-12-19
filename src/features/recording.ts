import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder,
  useAudioRecorderState, type RecordingOptions } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { File } from 'expo-file-system';

const channel = 'expo_audio_recording_channel';
const options: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, sampleRate: 16_000, bitRate: 64_000,
};
const limitSeconds = 90;
type Capture = { phase: 'starting' | 'recording' | 'stopping'; background: boolean };

export function discardRecording(uri?: string) {
  if (!uri) return;
  try { new File(uri).delete(); } catch { /* The cache file may already be gone. */ }
}

async function canShowRecordingNotification() {
  const configuration = await Notifications.setNotificationChannelAsync(channel, {
    name: 'Audio recording', importance: Notifications.AndroidImportance.LOW,
    sound: null, enableVibrate: false, showBadge: false,
  });
  if (configuration?.importance === Notifications.AndroidImportance.NONE) return false;
  const permission = await Notifications.requestPermissionsAsync();
  return permission.granted;
}

export function useAndroidRecording(onAudio: (uri: string) => void, setMessage: (message: string) => void) {
  const current = useRef<Capture | undefined>(undefined);
  const pending = useRef<string | undefined>(undefined);
  const [phase, setPhase] = useState<Capture['phase'] | 'review'>();
  const [background, setBackground] = useState(false);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const audioCallback = useRef(onAudio);
  audioCallback.current = onAudio;
  const recorder = useAudioRecorder(options, status => {
    if (!status.isFinished || !current.current || current.current.phase === 'starting') return;
    current.current = undefined;
    if (!status.hasError && status.url) {
      pending.current = status.url;
      setPhase('review');
      void reviewWhenActive();
    } else {
      discardRecording(recorder.uri ?? undefined);
      void setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false }).catch(() => {});
      setPhase(undefined);
      setMessage('The recording could not be saved. Try again and speak for a little longer.');
    }
  });
  const status = useAudioRecorderState(recorder, 500);

  async function reviewWhenActive() {
    if (AppState.currentState !== 'active' || !pending.current) return;
    const uri = pending.current;
    pending.current = undefined;
    await setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false }).catch(() => {});
    setPhase(undefined);
    audioCallback.current(uri);
  }

  async function stop() {
    if (current.current?.phase !== 'recording') return;
    current.current.phase = 'stopping';
    setPhase('stopping');
    try {
      await recorder.stop();
    } catch {
      // A notification stop or the duration limit may have stopped the same native recorder first.
      // The native completion event handles the successful or failed result in either case.
      if (recorder.getStatus().isRecording) {
        if (current.current) current.current.phase = 'recording';
        setPhase('recording');
        setMessage('Recording is still active. Tap Stop again.');
      }
    }
  }

  const onStateChange = useRef<(active: boolean) => void>(() => {});
  onStateChange.current = active => {
    if (active) void reviewWhenActive();
    else if (current.current?.phase === 'recording' && !current.current.background) void stop();
  };
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => onStateChange.current(state === 'active'));
    return () => { subscription.remove(); discardRecording(pending.current); };
  }, []);

  async function start() {
    if (Platform.OS !== 'android' || current.current || pending.current || AppState.currentState !== 'active') return;
    const capture: Capture = { phase: 'starting', background: false };
    current.current = capture;
    setPhase('starting');
    setPermissionBlocked(false);
    setMessage('');
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setPermissionBlocked(!permission.canAskAgain);
        throw new Error('Allow microphone access to record a voice note.');
      }
      capture.background = await canShowRecordingNotification().catch(() => false);
      if (AppState.currentState !== 'active') throw new Error('Open NeoMemory before starting a recording.');
      await setAudioModeAsync({
        allowsRecording: true, allowsBackgroundRecording: capture.background, interruptionMode: 'doNotMix',
      });
      await recorder.prepareToRecordAsync();
      if (AppState.currentState !== 'active') throw new Error('Open NeoMemory before starting a recording.');
      capture.phase = 'recording';
      recorder.record({ forDuration: limitSeconds });
      setBackground(capture.background);
      setPhase('recording');
    } catch (error) {
      current.current = undefined;
      if (recorder.getStatus().canRecord) {
        await recorder.stop().catch(() => {});
        discardRecording(recorder.uri ?? undefined);
      }
      await setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false }).catch(() => {});
      setPhase(undefined);
      setMessage(error instanceof Error && /^(Allow|Open NeoMemory)/.test(error.message)
        ? error.message : 'Recording could not start. Check the microphone and try again.');
    }
  }

  const seconds = Math.floor(status.durationMillis / 1000);
  const timer = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const label = phase === 'starting' ? 'Requesting microphone…' :
    phase === 'recording' ? 'Recording ' + timer + (background ? ' · Use Stop in your notifications when away.' :
      ' · Keep NeoMemory open. Enable notifications for background recording.') :
    phase === 'stopping' ? 'Finishing recording…' : 'Recording finished. Return to NeoMemory to review it.';

  return { active: Boolean(phase), recording: phase === 'recording', label, start, stop, permissionBlocked };
}
