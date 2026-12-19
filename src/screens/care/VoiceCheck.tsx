import { useEffect, useRef, useState } from 'react';
import {
  Image, Platform, Share, StyleSheet, Text, View,
} from 'react-native';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { GroupedCard } from '../../components/ui';
import {
  analyseVoiceCheck, checkSeconds, useVoiceCheck, type VoiceCheckSession,
} from '../../features/voiceCheck';
import { Body, Button, Icon, Notice, Section } from '../../ui/controls';
import { useTheme } from '../../ui/theme';

export function VoiceCheck() {
  const theme = useTheme();
  const check = useVoiceCheck();
  const [phase, setPhase] = useState<'idle' | 'recording' | 'done'>('idle');
  const [secondsLeft, setSecondsLeft] = useState(checkSeconds);
  const [live, setLive] = useState('');
  const [error, setError] = useState('');
  const [latest, setLatest] = useState<VoiceCheckSession>();
  const finalRef = useRef('');
  const liveRef = useRef('');
  const pausesRef = useRef<number[]>([]);
  const pauseStartRef = useRef<number | undefined>(undefined);
  const startedAtRef = useRef(0);
  const activeRef = useRef(false);
  const stoppingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useSpeechRecognitionEvent('result', event => {
    if (!activeRef.current) return;
    const text = event.results[0]?.transcript?.trim();
    if (!text) return;
    liveRef.current = text;
    if (event.isFinal) finalRef.current = [finalRef.current, text].filter(Boolean).join(' ');
    setLive(text);
  });

  useSpeechRecognitionEvent('speechstart', () => {
    if (!activeRef.current) return;
    if (pauseStartRef.current !== undefined) {
      pausesRef.current.push(Date.now() - pauseStartRef.current);
      pauseStartRef.current = undefined;
    }
  });

  useSpeechRecognitionEvent('speechend', () => {
    if (!activeRef.current) return;
    pauseStartRef.current = Date.now();
  });

  useSpeechRecognitionEvent('error', event => {
    if (!activeRef.current) return;
    // Stopping on purpose can surface a benign error from the recognizer.
    if (stoppingRef.current) {
      stopSession();
      return;
    }
    if (event.error === 'not-allowed') {
      abortSession('Allow microphone access in your phone settings.');
      return;
    }
    if (event.error === 'language-not-supported' || event.error === 'service-not-allowed') {
      abortSession('Install the offline English speech model in Settings to run this check.');
      return;
    }
    stopSession();
  });

  useSpeechRecognitionEvent('end', () => {
    if (activeRef.current) stopSession();
  });

  useEffect(() => () => {
    activeRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    try { ExpoSpeechRecognitionModule.abort(); } catch { /* Nothing was running. */ }
  }, []);

  function stopSession() {
    if (!activeRef.current) return;
    activeRef.current = false;
    stoppingRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    const durationMs = Math.min(checkSeconds * 1000, Date.now() - startedAtRef.current);
    // Prefer the final transcript, but keep what was heard if no final arrived.
    const transcript = (finalRef.current || liveRef.current).trim();
    setPhase('done');
    if (!transcript) {
      setError('No speech was captured. Try again in a quiet room.');
      return;
    }
    const session: VoiceCheckSession = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2),
      at: Date.now(),
      transcript,
      metrics: analyseVoiceCheck(transcript, durationMs, pausesRef.current),
    };
    setLatest(session);
    void check.save(session);
  }

  function abortSession(message: string) {
    if (!activeRef.current) return;
    activeRef.current = false;
    stoppingRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    try { ExpoSpeechRecognitionModule.abort(); } catch { /* Nothing was running. */ }
    setPhase('done');
    setError(message);
  }

  async function startSession() {
    setError('');
    setLive('');
    setLatest(undefined);
    finalRef.current = '';
    liveRef.current = '';
    pausesRef.current = [];
    pauseStartRef.current = undefined;
    stoppingRef.current = false;

    if (Platform.OS === 'android' && Number(Platform.Version) < 33) {
      setError('This check needs Android 13 or newer.');
      return;
    }
    if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
      setError('On-device speech recognition is not available on this device.');
      return;
    }
    const permission = await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync();
    if (!permission.granted) {
      setError('Allow microphone access to run the check.');
      return;
    }

    startedAtRef.current = Date.now();
    activeRef.current = true;
    setPhase('recording');
    setSecondsLeft(checkSeconds);
    timerRef.current = setInterval(() => {
      const left = Math.max(0, checkSeconds - Math.floor((Date.now() - startedAtRef.current) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        stoppingRef.current = true;
        ExpoSpeechRecognitionModule.stop();
      }
    }, 250);
    ExpoSpeechRecognitionModule.start({
      lang: 'en-US',
      interimResults: true,
      continuous: true,
      requiresOnDeviceRecognition: true,
    });
  }

  function cancelSession() {
    activeRef.current = false;
    stoppingRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    try { ExpoSpeechRecognitionModule.abort(); } catch { /* Nothing was running. */ }
    setPhase('idle');
    setLive('');
  }

  function shareTrend() {
    const lines = [
      'NeoMemory voice check trend',
      ...check.sessions.slice(0, 8).map(session =>
        `${new Date(session.at).toLocaleDateString()} · ${session.metrics.words} words · ` +
        `${session.metrics.wordsPerMinute} wpm · ${session.metrics.fillers} fillers · ` +
        `longest pause ${(session.metrics.longestPauseMs / 1000).toFixed(1)} s · ` +
        `picture details ${Math.round(session.metrics.coverage * 100)}%`),
      '',
      'Not a diagnosis - a trend to discuss with a doctor.',
    ];
    void Share.share({ title: 'Voice check trend', message: lines.join('\n') });
  }

  const lastAt = check.sessions[0]?.at;
  const daysSince = lastAt ? Math.floor((Date.now() - lastAt) / 86400000) : undefined;
  const nextIn = daysSince === undefined ? 0 : Math.max(0, 7 - daysSince);

  return (
    <>
      <GroupedCard contentStyle={styles.card}>
        <Section>This week's picture</Section>
        <Image
          source={require('../../../assets/care/photo-recall.png')}
          style={styles.picture}
          resizeMode="cover"
          accessibilityLabel="Four objects: a yellow boot, a red picnic basket, a green watering can, and a blue and white ball"
        />
        {phase === 'idle' ? (
          <>
            <Body>
              Look at the picture. When you start, describe everything you see for up to
              60 seconds. There are no wrong answers.
            </Body>
            {nextIn > 0 ? <Body>Next weekly check in {nextIn} day{nextIn === 1 ? '' : 's'} - you can still do one now.</Body> : null}
            <Button label="Start 60-second check" icon="mic-outline" onPress={() => void startSession()} />
          </>
        ) : null}
        {phase === 'recording' ? (
          <>
            <View style={styles.timerRow}>
              <Icon name="mic" size={22} color={theme.accent} />
              <Text style={[styles.timer, { color: theme.text }]}>{secondsLeft}s left</Text>
            </View>
            <Body>{live || 'Listening… describe the picture.'}</Body>
            <Button label="Stop early" variant="secondary"
              onPress={() => { stoppingRef.current = true; ExpoSpeechRecognitionModule.stop(); }} />
            <Button label="Cancel" variant="secondary" onPress={cancelSession} />
          </>
        ) : null}
        {phase === 'done' ? (
          <Button label="Do another check" icon="refresh-outline" variant="secondary"
            onPress={() => { setPhase('idle'); setLive(''); }} />
        ) : null}
        {error ? <Notice>{error}</Notice> : null}
      </GroupedCard>

      {latest ? (
        <GroupedCard contentStyle={styles.card}>
          <Section>Today's result</Section>
          <Metric label="Words spoken" value={`${latest.metrics.words}`} />
          <Metric label="Words per minute" value={`${latest.metrics.wordsPerMinute}`} />
          <Metric label="Filler words" value={`${latest.metrics.fillers}`} />
          <Metric label="Longest pause" value={`${(latest.metrics.longestPauseMs / 1000).toFixed(1)} s`} />
          <Metric label="Pauses over 1.5 s" value={`${latest.metrics.longPauses}`} />
          <Metric label="Picture details" value={`${Math.round(latest.metrics.coverage * 100)}%`} />
          <Metric label="Different words" value={`${Math.round(latest.metrics.uniqueRatio * 100)}%`} />
          {latest.metrics.missed.length
            ? <Body>Not mentioned: {latest.metrics.missed.join(', ')}.</Body>
            : <Body>You mentioned every key detail in the picture.</Body>}
          <Section>What I heard</Section>
          <Body>{latest.transcript}</Body>
        </GroupedCard>
      ) : null}

      <GroupedCard contentStyle={styles.card}>
        <Section>Your trend</Section>
        {check.error ? <Notice>{check.error}</Notice> : null}
        {check.sessions.length ? (
          <>
            <Body>
              Saved on this phone · {check.sessions.length} check{check.sessions.length === 1 ? '' : 's'}.
            </Body>
            {check.sessions.slice(0, 8).map(session => (
              <View key={session.id} style={styles.trendRow}>
                <Text style={[styles.trendDate, { color: theme.muted }]}>
                  {new Date(session.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                </Text>
                <View style={[styles.barTrack, { backgroundColor: theme.recessed }]}>
                  <View style={[styles.barFill, {
                    width: `${Math.min(100, session.metrics.wordsPerMinute)}%`,
                    backgroundColor: theme.sageText,
                  }]} />
                </View>
                <Text style={[styles.trendValue, { color: theme.muted }]}>
                  {session.metrics.wordsPerMinute} wpm · {Math.round(session.metrics.coverage * 100)}%
                </Text>
              </View>
            ))}
            <Button label="Share summary" icon="share-outline" variant="secondary" onPress={shareTrend} />
          </>
        ) : <Body>Results will appear here after the first check.</Body>}
        <Notice>
          This is a trend to show your doctor, not a diagnosis. It only looks at words,
          pauses, and how much of the picture you described.
        </Notice>
      </GroupedCard>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.metricRow}>
      <Text style={[styles.metricLabel, { color: theme.text }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16 },
  picture: { width: '100%', height: 220, borderRadius: 16 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timer: { fontSize: 22, fontWeight: '700' },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  metricLabel: { fontSize: 15 },
  metricValue: { fontSize: 15, fontWeight: '700' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trendDate: { width: 52, fontSize: 12 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  trendValue: { fontSize: 12, minWidth: 92, textAlign: 'right' },
});
