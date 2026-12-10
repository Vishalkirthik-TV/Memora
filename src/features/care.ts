import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const careTopics = ['Meals', 'Hydration', 'Sleep', 'Mood', 'Hygiene', 'Activity', 'Health'] as const;
export const routineKinds = ['Daily care', 'Medication', 'Appointment'] as const;
export type CareTopic = typeof careTopics[number];
export type RoutineKind = typeof routineKinds[number];

export type CareNote = { id: string; topic: CareTopic; text: string; at: number };
export type Routine = { id: string; kind: RoutineKind; title: string; when: string };
export type Completion = { routineId: string; title: string; kind: RoutineKind; day: string; at: number };
export type CareActivity = 'Look again' | 'Pick the category' | 'Put it in order' | 'Garden pairs' |
  'Lantern trail' | 'Picnic baskets' | 'Firefly glade' | 'Mosaic workshop' | 'Charm stacks' |
  'Photo recall' | 'Lantern details' | 'Quiet pause' | 'Gentle movement';
export type HelpCard = { name: string; contact: string; phone: string; details: string };
type Activity = { name: CareActivity; at: number };

export type CareData = {
  notes: CareNote[];
  routines: Routine[];
  completions: Completion[];
  activities: Activity[];
  help: HelpCard;
};

const key = 'memora.care.v1';
const empty: CareData = {
  notes: [], routines: [], completions: [], activities: [],
  help: { name: '', contact: '', phone: '', details: '' },
};

export function localDay(time = Date.now()) {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

export function careTimestamp(at: number) {
  return new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function careSummary(data: CareData, now = Date.now()) {
  const startOfWindow = new Date(now);
  startOfWindow.setHours(0, 0, 0, 0);
  startOfWindow.setDate(startOfWindow.getDate() - 6);
  const start = startOfWindow.getTime();
  const notes = data.notes.filter(item => item.at >= start && item.at <= now);
  const completions = data.completions.filter(item => item.at >= start && item.at <= now);
  const activities = data.activities.filter(item => item.at >= start && item.at <= now);
  return { notes, completions, activities };
}

export function useCare() {
  const [data, setData] = useState<CareData>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stored = useRef<CareData | undefined>(undefined);
  const pending = useRef(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const saved = await AsyncStorage.getItem(key);
      const value: CareData = saved ? JSON.parse(saved) : empty;
      stored.current = value;
      setData(value);
    } catch {
      setError('Care information could not be opened. Please try again.');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(change: (previous: CareData) => CareData) {
    if (!stored.current || pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const next = change(stored.current);
      await AsyncStorage.setItem(key, JSON.stringify(next));
      stored.current = next;
      setData(next);
      return true;
    } catch {
      setError('The change could not be saved. Please try again.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function addNote(topic: CareTopic, text: string) {
    return update(previous => ({
      ...previous, notes: [{ id: makeId(), topic, text: text.trim(), at: Date.now() }, ...previous.notes],
    }));
  }

  function saveRoutine(routine: Omit<Routine, 'id'> & { id?: string }) {
    return update(previous => {
      const value: Routine = { ...routine, id: routine.id ?? makeId(), title: routine.title.trim(), when: routine.when.trim() };
      const routines = routine.id ? previous.routines.map(item => item.id === routine.id ? value : item) :
        [...previous.routines, value];
      return { ...previous, routines };
    });
  }

  function toggleRoutine(routine: Routine, at = Date.now()) {
    const day = localDay(at);
    const isSame = (item: Completion) => item.routineId === routine.id &&
      (routine.kind === 'Appointment' || item.day === day);
    return update(previous => ({
      ...previous, completions: previous.completions.some(isSame) ? previous.completions.filter(item => !isSame(item)) :
        [{ routineId: routine.id, title: routine.title, kind: routine.kind, at, day }, ...previous.completions],
    }));
  }

  return {
    data, busy, error, load, addNote, saveRoutine, toggleRoutine,
    deleteNote: (id: string) => update(previous => ({ ...previous, notes: previous.notes.filter(item => item.id !== id) })),
    deleteRoutine: (id: string) => update(previous => ({ ...previous, routines: previous.routines.filter(item => item.id !== id) })),
    saveHelp: (help: HelpCard) => update(previous => ({ ...previous, help })),
    recordActivity: (name: CareActivity) => update(previous => ({
      ...previous, activities: [{ name, at: Date.now() }, ...previous.activities],
    })),
  };
}

function makeId() {
  return Date.now() + '-' + Math.random().toString(36).slice(2);
}
