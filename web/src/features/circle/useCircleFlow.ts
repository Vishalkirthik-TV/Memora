// Web is independently deployable. Expo and Vite supply their own React
// hooks so neither renderer loads a second React instance.
type Hooks = Pick<typeof import('react'), 'useRef' | 'useState'> & {
  // Keep the callback structural across React versions with distinct cleanup symbols.
  useEffect(effect: () => void, dependencies: readonly unknown[]): void;
};

export const types = ['Nurse', 'Doctor', 'Parent / Guardian / Relative', 'Friend', 'Other'];
export type Role = 'patient' | 'caregiver';
export type Setup = 'legacy' | 'started' | 'complete';
export type Step = 'role' | 'type' | 'details' | 'link' | 'review';
type Screen = Step | 'loading' | 'manage' | 'home' | 'join';
interface Fields {
  role: Role; name: string; birthday: string; relation: string; phone: string; careType: string; destination: string;
}
export interface Profile extends Fields { id: string; setup: Setup; photoUrl: string | null }
export interface Member { id: string; name: string; relation: string; status: 'active' | 'pending'; careType?: string; phone?: string }
export interface Circle {
  profile: Profile;
  invitation?: { code: string; link: string; paused: boolean; expiresAt: string };
  members: Member[];
  draft?: Partial<Fields> & { step?: Step };
}
export type Call = <T>(path: string, body?: unknown, mime?: string) => Promise<T>;
const initial: Fields = { role: 'patient', name: '', birthday: '', relation: 'Self', phone: '', careType: '', destination: '' };
export const captions = {
  role: ['Who is this space for?', 'Choose how you’ll use NeoMemory.'],
  type: ['How do you help?', 'Choose the description that fits you best.'],
  details: ['A little about you', 'Use the name and photo people will recognize.'],
  link: ['Find a Care Circle', 'Connect with the person you support.'],
  join: ['Join a Care Circle', 'Use an invitation, join code or patient email.'],
  review: ['Are all the details correct?', 'Take a moment to check before continuing.'],
  manage: ['Your Care Circle', 'Manage your profile and the people you share with.'],
  loading: ['Opening your space…', ''],
  home: ['Your space', ''],
};
export const portraitHelp = 'Choose a clear, front-facing photo of just you. Your private photo is shared with your circle and can be used for face recognition on the patient’s computer with permission.';

export function inviteFrom(value: string) {
  return /[?#&]invite=([^&#\s]*)/.exec(value)?.[1] || '';
}

function destination(value: string) {
  const key = inviteFrom(value) || value.trim();
  if (/^[a-f0-9]{64}$/.test(key)) return { token: key };
  if (/^[0-9a-f]{8}$/i.test(key)) return { code: key.toUpperCase() };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) return { email: key };
  throw new Error('Enter the patient’s email, a valid link or an 8-character code.');
}

export function useCircleFlow({ useEffect, useRef, useState }: Hooks, call: Call, invite: string, clearInvite: () => void, startInSettings = false) {
  const [state, setState] = useState<Circle>();
  const [screen, setScreen] = useState<Screen>('loading');
  const [form, setForm] = useState<Fields>(initial);
  const [patient, setPatient] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const loadedSetup = useRef<Setup | undefined>(undefined);
  const [activeId, select] = useState('');
  const complete = state?.profile.setup === 'complete';
  const editing = complete && ['type','details','review'].includes(screen);
  const isPatient = form.role === 'patient';
  const active = state?.members.filter(m => m.status === 'active') ?? [];
  const selected = activeId ? active.find(m => m.id === activeId) : active[0];
  const steps: Step[] = editing ? (isPatient ? ['details','review'] : ['type','details','review']) :
    isPatient ? ['role','details','review'] : ['role','type','details','link','review'];
  const progress = steps.indexOf(screen as Step) + 1;
  const [title, subtitle] = captions[screen];

  function change(values: Partial<Fields>) {
    setForm(old => ({ ...old, ...values }));
    if (values.destination !== undefined) setPatient('');
    setError('');
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(''); setNotice('');
    try { await action(); }
    catch (e) {
      const expired = (e as { status?: number }).status === 410;
      if (expired) {
        clearInvite(); setPatient(''); change({ destination: '' });
        setScreen(loadedSetup.current === 'complete' ? 'join' : 'link');
      }
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally { lock.current = false; setBusy(false); }
  }
  function profileFields(data: Circle): Fields {
    const p = data.profile;
    return { role: p.role || 'patient', name: p.name === 'New member' ? '' : p.name,
      relation: p.relation || (p.role === 'caregiver' ? '' : 'Self'), birthday: p.birthday || '',
      phone: p.phone || '', careType: p.careType || '', destination: '' };
  }
  async function preview(value: string) {
    const input = destination(value);
    if ('email' in input) { setPatient(''); return; }
    const result = await call<{name: string}>('/preview', input);
    setPatient(result.name);
  }
  function load() {
    return run(async () => {
      const data = await call<Circle>('');
      setState(data);
      const p = data.profile;
      loadedSetup.current = p.setup;
      const { step, ...draft } = data.draft ?? {};
      const fields = { ...profileFields(data), ...draft };
      if (invite && p.role !== 'patient') {
        fields.destination = invite;
        if (fields.role !== 'caregiver') fields.relation = '';
        fields.role = 'caregiver';
      }
      setForm(fields);
      if (p.setup !== 'complete' && (p.setup !== 'legacy' || invite)) {
        setScreen(step || 'role');
        if (step === 'review' && fields.role === 'caregiver') {
          setScreen('link'); await preview(fields.destination); setScreen('review');
        }
      } else if (invite && p.role === 'caregiver') {
        setScreen('join');
        await preview(invite);
      } else {
        if (invite) { clearInvite(); setNotice('Only a caregiver account can join an invitation.'); }
        const showSettings = startInSettings && p.role !== 'caregiver';
        const first = data.members.find(m => m.status === 'active');
        if (p.role === 'caregiver' && first) select(first.id);
        setScreen(showSettings || invite ? 'manage' : 'home');
      }
    });
  }
  useEffect(() => { void load(); }, []);
  const lastInvite = useRef(invite);
  useEffect(() => {
    if (invite && invite !== lastInvite.current && !busy) {
      lastInvite.current = invite;
      void load();
    }
    if (!invite) lastInvite.current = '';
  }, [invite, busy]);

  function upload(bytes: unknown, mime: string) {
    return run(async () => {
      const { photoUrl } = await call<{ photoUrl: string }>('/portrait', bytes, mime);
      setState(old => old && { ...old, profile: { ...old.profile, photoUrl } });
    });
  }

  function go(step: Step, fields = form) {
    return run(async () => {
      if (!complete) await call('/draft', { ...fields, step });
      setForm(fields); setScreen(step);
    });
  }
  function choose(role: Role) {
    if (state?.profile.role && role !== state.profile.role) {
      setError('Use your existing account role to finish setup.');
      return;
    }
    const same = role === form.role;
    const next = { ...form, role, relation: same ? form.relation : role === 'patient' ? 'Self' : '',
      destination: role === 'patient' ? '' : form.destination };
    if (role === 'patient') { clearInvite(); setPatient(''); }
    return go(role === 'patient' ? 'details' : 'type', next);
  }
  function validate() {
    if (!form.name.trim() || !form.relation.trim()) throw new Error('Add your name and relationship.');
    const date = new Date(form.birthday + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== form.birthday ||
        form.birthday < '1900-01-01' || date.getTime() > Date.now()) throw new Error('Enter a valid birthday in the past.');
    if (!isPatient && !/^(?:\+|00)[1-9]\d{6,14}$/.test(form.phone.replace(/[\s().-]/g, '')))
      throw new Error('Add your phone with its country code, for example +91 98765 43210.');
    if (!state?.profile.photoUrl) throw new Error('A profile photo is required.');
  }
  function next() {
    return run(async () => {
      if (screen === 'details' || screen === 'review') validate();
      if (screen === 'review' || screen === 'join') {
        if (screen === 'join' && !patient && !form.destination.includes('@')) {
          await preview(form.destination); return;
        }
        const { destination: value, phone, careType, ...basic } = form;
        const profile = isPatient ? basic : { ...basic, phone, careType };
        const input = !isPatient && !editing ? destination(value) : undefined;
        const data = screen === 'join' ? await call<Circle>('/join', input)
          : await call<Circle>('/confirm', { profile, destination: input });
        clearInvite(); setPatient(''); setState(data); setForm(profileFields(data));
        const joined = data.members.find(m => m.status === 'active' && !active.some(a => a.id === m.id));
        if (joined) select(joined.id);
        setNotice(editing ? 'Profile updated.' : input && 'email' in input
          ? 'If the email matches a patient, they can now approve your request.'
          : isPatient ? 'Your circle is ready. Share an invitation whenever you’re ready.' : 'Your Care Circle is connected.');
        setScreen(editing || isPatient || (screen === 'join' && !joined) ||
          !data.members.some(m => m.status === 'active') ? 'manage' : 'home');
        return;
      }
      let step: Step = 'review';
      if (screen === 'details' && !isPatient && !editing) {
        step = 'link';
        if (form.destination && !form.destination.includes('@')) {
          await call('/draft', { ...form, step: 'link' });
          setScreen('link');
          await preview(form.destination);
          step = 'review';
        }
      }
      if (screen === 'link') await preview(form.destination);
      if (!complete) await call('/draft', { ...form, step });
      setScreen(step);
    });
  }
  function back() {
    setError(''); setNotice('');
    if (screen === 'join') { clearInvite(); setScreen('manage'); setPatient(''); change({ destination: '' }); return; }
    const previous = steps[progress - 2];
    if (previous) return go(previous);
    setScreen('manage');
  }
  function manage(path: string, values?: unknown) {
    return run(async () => {
      const data = await call<Circle>(path, values);
      setState(data); setNotice(path ? 'Circle updated.' : 'Up to date.');
    });
  }
  function open(page: 'edit' | 'join' | 'home' | 'manage') {
    setError(''); setNotice(''); setPatient('');
    if (state) setForm(profileFields(state));
    setScreen(page === 'edit' ? (complete ? (state?.profile.role === 'caregiver' ? 'type' : 'details') : 'role') : page);
    if (page === 'manage') void manage('');
  }
  const action = screen === 'review' ? (editing ? 'Save changes' : isPatient ? 'Create my circle' : 'Confirm and continue')
    : screen === 'join' ? (patient ? 'Join circle' : form.destination.includes('@') ? 'Request access' : 'Check invitation') : 'Continue';
  return { state, form, change, screen, busy, error, notice, setError, setNotice, steps, progress, editing, complete,
    title, subtitle, isPatient, patient, active, selected, select, action, go, choose, upload, next, back, load, manage, open };
}
export type CircleFlow = ReturnType<typeof useCircleFlow>;
