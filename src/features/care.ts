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
export type EmergencyContact = { id: string; name: string; relationship: string; phone: string };
export type MedicalInfo = {
  bloodType: string;
  allergies: string;
  conditions: string;
  medications: string;
  notes: string;
};
export type AboutMe = {
  likes: string;
  fears: string;
  calming: string;
  communication: string;
};
export type HelpCard = {
  name: string;
  details: string;
  emergencyNumber: string;
  contacts: EmergencyContact[];
  medical: MedicalInfo;
  about: AboutMe;
};
type Activity = { name: CareActivity; at: number };

export type CareData = {
  notes: CareNote[];
  routines: Routine[];
  completions: Completion[];
  activities: Activity[];
  help: HelpCard;
};

const key = 'memora.care.v1';
export const defaultEmergencyNumber = '112';
const emptyMedical: MedicalInfo = {
  bloodType: '', allergies: '', conditions: '', medications: '', notes: '',
};
const emptyAbout: AboutMe = { likes: '', fears: '', calming: '', communication: '' };
const emptyHelp: HelpCard = {
  name: '', details: '', emergencyNumber: defaultEmergencyNumber, contacts: [],
  medical: emptyMedical, about: emptyAbout,
};

function text(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function normalizeContacts(value: unknown, legacyContact: unknown, legacyPhone: unknown): EmergencyContact[] {
  const contacts = Array.isArray(value) ? value.flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    const contact = item as Partial<EmergencyContact>;
    const phone = text(contact.phone);
    if (!phone.trim()) return [];
    return [{
      id: text(contact.id, makeId()),
      name: text(contact.name),
      relationship: text(contact.relationship),
      phone,
    }];
  }) : [];
  // Older versions stored a single contact and phone number.
  if (!contacts.length && (text(legacyContact) || text(legacyPhone))) {
    contacts.push({
      id: makeId(),
      name: text(legacyContact),
      relationship: '',
      phone: text(legacyPhone),
    });
  }
  return contacts;
}

function normalizeHelp(value: unknown): HelpCard {
  if (!value || typeof value !== 'object') return emptyHelp;
  const help = value as Partial<HelpCard> & { contact?: unknown; phone?: unknown };
  const medical: Partial<MedicalInfo> =
    help.medical && typeof help.medical === 'object' ? help.medical : {};
  const about: Partial<AboutMe> =
    help.about && typeof help.about === 'object' ? help.about : {};
  return {
    name: text(help.name),
    details: text(help.details),
    emergencyNumber: text(help.emergencyNumber).trim() || defaultEmergencyNumber,
    contacts: normalizeContacts(help.contacts, help.contact, help.phone),
    medical: {
      bloodType: text(medical.bloodType),
      allergies: text(medical.allergies),
      conditions: text(medical.conditions),
      medications: text(medical.medications),
      notes: text(medical.notes),
    },
    about: {
      likes: text(about.likes),
      fears: text(about.fears),
      calming: text(about.calming),
      communication: text(about.communication),
    },
  };
}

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
      const parsed = saved ? JSON.parse(saved) as Partial<CareData> : {};
      const value: CareData = {
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
        routines: Array.isArray(parsed.routines) ? parsed.routines : [],
        completions: Array.isArray(parsed.completions) ? parsed.completions : [],
        activities: Array.isArray(parsed.activities) ? parsed.activities : [],
        help: normalizeHelp(parsed.help),
      };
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
    saveContact: (contact: EmergencyContact) => update(previous => ({
      ...previous,
      help: {
        ...previous.help,
        contacts: previous.help.contacts.some(item => item.id === contact.id)
          ? previous.help.contacts.map(item => item.id === contact.id ? contact : item)
          : [...previous.help.contacts, contact],
      },
    })),
    deleteContact: (id: string) => update(previous => ({
      ...previous,
      help: { ...previous.help, contacts: previous.help.contacts.filter(item => item.id !== id) },
    })),
    saveMedical: (medical: MedicalInfo) => update(previous => ({
      ...previous, help: { ...previous.help, medical },
    })),
    recordActivity: (name: CareActivity) => update(previous => ({
      ...previous, activities: [{ name, at: Date.now() }, ...previous.activities],
    })),
  };
}

export function makeId() {
  return Date.now() + '-' + Math.random().toString(36).slice(2);
}
