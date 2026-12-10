import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';

export type VoiceMode = 'note' | 'find';
export const speechLocale = 'en-US';
const modelMessage = 'Offline English recognition is unavailable. Install the English speech model or check speech settings.';
type Session = {
  mode: VoiceMode; uri?: string; text: string; segments: string[];
  started: boolean; stopping?: boolean; timer?: ReturnType<typeof setTimeout>;
};

export function useDictation(
  onResult: (mode: VoiceMode, text: string, audioUri?: string) => void,
  setMessage: (message: string) => void
) {
  const android = Platform.OS === 'android';
  const session = useRef<Session | undefined>(undefined);
  const [active, setActive] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [setup, setSetup] = useState<'model' | 'settings'>();
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  function finish(text?: string, message?: string) {
    const current = session.current;
    if (!current) return;
    clearTimeout(current.timer);
    session.current = undefined;
    setActive(false);
    setListening(false);
    if (text) onResultRef.current(current.mode, text, current.uri);
    else if (message) setMessage(message + (current.uri ? ' Your recording is still in the draft.' : ''));
    if (current.uri && !text) onResultRef.current(current.mode, '', current.uri);
  }

  useSpeechRecognitionEvent('result', event => {
    const current = session.current;
    const text = event.results[0]?.transcript.trim();
    if (!current || !text) return;
    if (current.uri && event.isFinal && current.segments.at(-1) !== text) current.segments.push(text);
    current.text = current.uri ? [...current.segments, ...(event.isFinal ? [] : [text])].join(' ') : text;
    setHeard(current.text);
  });

  useSpeechRecognitionEvent('start', () => {
    if (session.current && !session.current.uri) setListening(true);
  });

  useSpeechRecognitionEvent('error', event => {
    if (!session.current) return;
    if (event.error === 'language-not-supported' || event.error === 'service-not-allowed') {
      setSetup(android ? 'model' : undefined);
      finish(undefined, modelMessage);
    } else if (event.error === 'not-allowed') {
      setSetup('settings');
      finish(undefined, 'Allow microphone access in your phone settings.');
    } else {
      finish(session.current.text, event.error === 'no-speech'
        ? 'No speech was detected.' : 'The phone could not transcribe this audio on-device.');
    }
  });

  useSpeechRecognitionEvent('end', () => {
    finish(session.current?.text, 'No speech was detected.');
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      const current = session.current;
      if (!current || current.uri || state === 'active' || (state === 'inactive' && !current.started)) return;
      finish();
      if (current.started) ExpoSpeechRecognitionModule.abort();
    });
    return () => {
      sub.remove();
      clearTimeout(session.current?.timer);
    };
  }, []);

  async function listen(mode: VoiceMode, uri?: string) {
    if (session.current || AppState.currentState !== 'active') return;
    const current: Session = { mode, uri, text: '', segments: [], started: false };
    session.current = current;
    setActive(true);
    setHeard('');
    setSetup(undefined);
    setMessage('');
    try {
      if (android && Number(Platform.Version) < 33) {
        finish(undefined, 'Offline dictation requires Android 13 or newer.');
        return;
      }
      if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
        setSetup(android ? 'model' : undefined);
        finish(undefined, modelMessage);
        return;
      }

      const permission = await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync();
      if (session.current !== current) return;
      if (!permission.granted) {
        setSetup('settings');
        finish(undefined, 'Allow microphone access in your phone settings.');
        return;
      }

      let lang = speechLocale;
      if (android) {
        const supported = await ExpoSpeechRecognitionModule.getSupportedLocales({}).catch(() => undefined);
        lang = supported?.installedLocales.find(locale => locale.replace('_', '-').toLowerCase() === 'en-us') ??
          supported?.installedLocales.find(locale => /^en(?:[-_]|$)/i.test(locale)) ?? speechLocale;
        lang = lang.replace('_', '-');
      }
      if (session.current !== current) return;
      if (!uri && AppState.currentState !== 'active') { finish(); return; }

      current.started = true;
      current.timer = setTimeout(() => {
        if (session.current !== current) return;
        finish(current.text, 'On-device dictation took too long.');
        ExpoSpeechRecognitionModule.abort();
      }, uri ? 120_000 : 30_000);

      ExpoSpeechRecognitionModule.start({
        lang, interimResults: true, continuous: Boolean(uri), requiresOnDeviceRecognition: true,
        ...(uri && { audioSource: { uri, audioChannels: 1, sampleRate: 16_000, audioEncoding: 2 } }),
      });
    } catch {
      if (session.current === current) finish(undefined, 'The phone could not start offline dictation.');
    }
  }

  async function openSetup() {
    try {
      if (setup === 'settings') {
        await Linking.openSettings();
        return;
      }
      if (!android || Number(Platform.Version) < 33 || !ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
        setMessage('This device has no compatible on-device speech service. You can still record and keep audio notes.');
        return;
      }
      const result = await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: speechLocale });
      setMessage(result.status === 'download_success' ? 'English speech model installed. Try dictation again.' :
        result.status === 'download_canceled' ? 'Download canceled. Your draft is still available.' :
          'Complete the speech model download, then try dictation again.');
    } catch {
      setMessage('The model download could not start. Check your device’s speech recognition settings.');
    }
  }

  function stop() {
    const current = session.current;
    if (!current?.started || current.stopping) return;
    current.stopping = true;
    setListening(false);
    ExpoSpeechRecognitionModule.stop();
  }

  return { active, listening, heard, listen, stop, setup, openSetup };
}
