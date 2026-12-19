import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { voiceCheckKey } from './storageKeys';

export type VoiceCheckMetrics = {
  durationMs: number;
  words: number;
  wordsPerMinute: number;
  fillers: number;
  longestPauseMs: number;
  longPauses: number;
  uniqueRatio: number;
  coverage: number;
  mentioned: string[];
  missed: string[];
};

export type VoiceCheckSession = {
  id: string;
  at: number;
  transcript: string;
  metrics: VoiceCheckMetrics;
};

export type VoiceCheckData = { sessions: VoiceCheckSession[] };

export const checkSeconds = 60;

/** Key things in the description picture, used as an on-topic coverage proxy. */
export const pictureConcepts: { label: string; words: string[] }[] = [
  { label: 'Boot', words: ['boot', 'shoe', 'wellingtons', 'wellies'] },
  { label: 'Basket', words: ['basket', 'picnic', 'hamper'] },
  { label: 'Watering can', words: ['watering', 'water can'] },
  { label: 'Ball', words: ['ball', 'beach ball'] },
  { label: 'Yellow', words: ['yellow'] },
  { label: 'Red', words: ['red'] },
  { label: 'Green', words: ['green'] },
  { label: 'Blue', words: ['blue'] },
];

const fillerWords = new Set(['um', 'uh', 'erm', 'hmm', 'er', 'ah', 'eh']);
const fillerPhrases = ['you know', 'sort of', 'kind of', 'i mean'];

export function analyseVoiceCheck(
  transcript: string,
  durationMs: number,
  pauses: number[],
): VoiceCheckMetrics {
  const lower = transcript.toLowerCase();
  const words = lower.match(/[a-z']+/g) ?? [];
  const minutes = Math.max(durationMs, 1000) / 60_000;

  let fillers = words.filter(word => fillerWords.has(word)).length;
  for (const phrase of fillerPhrases) {
    fillers += lower.split(phrase).length - 1;
  }

  const mentioned = pictureConcepts
    .filter(concept => concept.words.some(word => lower.includes(word)))
    .map(concept => concept.label);
  const missed = pictureConcepts
    .filter(concept => !mentioned.includes(concept.label))
    .map(concept => concept.label);

  return {
    durationMs,
    words: words.length,
    wordsPerMinute: Math.round(words.length / minutes),
    fillers,
    longestPauseMs: pauses.length ? Math.max(...pauses) : 0,
    longPauses: pauses.filter(pause => pause >= 1500).length,
    uniqueRatio: words.length ? Math.round((new Set(words).size / words.length) * 100) / 100 : 0,
    coverage: Math.round((mentioned.length / pictureConcepts.length) * 100) / 100,
    mentioned,
    missed,
  };
}

function normalize(value: unknown): VoiceCheckData {
  if (!value || typeof value !== 'object') return { sessions: [] };
  const sessions = (value as Partial<VoiceCheckData>).sessions;
  if (!Array.isArray(sessions)) return { sessions: [] };
  return {
    sessions: sessions
      .filter(session => session && typeof session === 'object' &&
        typeof session.at === 'number' && session.metrics && typeof session.metrics === 'object')
      .slice(0, 52),
  };
}

export function useVoiceCheck() {
  const [sessions, setSessions] = useState<VoiceCheckSession[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const stored = useRef<VoiceCheckSession[]>([]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(voiceCheckKey)
      .then(raw => {
        if (!active) return;
        const value = raw ? normalize(JSON.parse(raw)) : { sessions: [] };
        stored.current = value.sessions;
        setSessions(value.sessions);
      })
      .catch(() => {
        if (active) setError('Your saved voice checks could not be opened.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  const save = useCallback(async (session: VoiceCheckSession) => {
    const next = [session, ...stored.current].slice(0, 52);
    try {
      await AsyncStorage.setItem(voiceCheckKey, JSON.stringify({ sessions: next }));
      stored.current = next;
      setSessions(next);
      setError('');
      return true;
    } catch {
      setError('This voice check could not be saved.');
      return false;
    }
  }, []);

  return { sessions, ready, error, save };
}

export type VoiceCheckController = ReturnType<typeof useVoiceCheck>;
