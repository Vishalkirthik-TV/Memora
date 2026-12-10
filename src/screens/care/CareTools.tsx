import { useState } from 'react';
import { Alert, Linking, Share, StyleSheet, Text, View } from 'react-native';
import {
  careSummary, careTimestamp, careTopics, localDay, routineKinds,
  type CareData, type CareTopic, type HelpCard, type Routine, type RoutineKind, type useCare,
} from '../../features/care';
import { Body, Button, Choice, Choices, Field, Notice, Section } from '../../ui/controls';
import { useTheme } from '../../ui/theme';

export type CareStore = ReturnType<typeof useCare> & { data: CareData };

function Panel({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.panel, { backgroundColor: theme.surface, borderColor: theme.line }]}>{children}</View>;
}

function LabeledField({ label, ...props }: React.ComponentProps<typeof Field> & { label: string }) {
  const theme = useTheme();
  return <View style={styles.field}>
    <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
    <Field accessibilityLabel={label} {...props} />
  </View>;
}

function confirmRemove(title: string, onRemove: () => void) {
  Alert.alert(title, undefined, [
    { text: 'Keep', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: onRemove },
  ], { cancelable: true });
}

export function CareLog({ store }: { store: CareStore }) {
  const [topic, setTopic] = useState<CareTopic>('Meals');
  const [text, setText] = useState('');
  return (
    <>
      <Choices>{careTopics.map(item => <Choice key={item} label={item} active={topic === item}
        disabled={store.busy} onPress={() => setTopic(item)} />)}</Choices>
      <LabeledField label="What would you like to record?" value={text} onChangeText={setText}
        multiline editable={!store.busy} maxLength={1500} />
      <Button label="Save care note" icon="checkmark" disabled={store.busy || !text.trim()} onPress={async () => {
        if (await store.addNote(topic, text)) setText('');
      }} />
      <Section>Care history</Section>
      {store.data.notes.length ? store.data.notes.map(note => (
        <Panel key={note.id}>
          <Body>{note.topic} · {careTimestamp(note.at)}</Body>
          <Body>{note.text}</Body>
          <Button label="Remove note" variant="danger" disabled={store.busy}
            onPress={() => confirmRemove('Remove this care note?', () => { void store.deleteNote(note.id); })} />
        </Panel>
      )) : <Body>Saved care notes will appear here.</Body>}
    </>
  );
}

type DraftRoutine = Omit<Routine, 'id'> & { id?: string };
const newRoutine: DraftRoutine = { title: '', when: '', kind: 'Daily care' };

export function CareRoutine({ store, onReminder }: { store: CareStore; onReminder: (routine: Routine) => void }) {
  const [draft, setDraft] = useState<DraftRoutine>();
  const today = localDay();
  function edit(values: Partial<DraftRoutine>) {
    setDraft(current => current && { ...current, ...values });
  }

  return (
    <>
      {draft ? (
        <Panel>
          <Section>{draft.id ? 'Edit routine item' : 'New routine item'}</Section>
          <Choices>{routineKinds.map((kind: RoutineKind) => <Choice key={kind} label={kind} active={draft.kind === kind}
            disabled={store.busy} onPress={() => edit({ kind })} />)}</Choices>
          <LabeledField label="Name" value={draft.title} onChangeText={title => edit({ title })}
            editable={!store.busy} maxLength={100} />
          <LabeledField label="When (optional)" value={draft.when} onChangeText={when => edit({ when })}
            placeholder={draft.kind === 'Appointment' ? 'For example, Friday at 10 am' : 'For example, after breakfast'}
            editable={!store.busy} maxLength={120} />
          <Button label="Save routine item" disabled={store.busy || !draft.title.trim()} onPress={async () => {
            if (await store.saveRoutine(draft)) setDraft(undefined);
          }} />
          <Button label="Cancel" variant="secondary" disabled={store.busy} onPress={() => setDraft(undefined)} />
        </Panel>
      ) : <Button label="Add routine item" icon="add" disabled={store.busy} onPress={() => setDraft(newRoutine)} />}

      {store.data.routines.length ? store.data.routines.map(item => {
        const done = store.data.completions.some(record => record.routineId === item.id &&
          (item.kind === 'Appointment' || record.day === today));
        return (
          <Panel key={item.id}>
            <Body>{item.kind}{item.when ? ' · ' + item.when : ''}</Body>
            <Section>{item.title}</Section>
            {done && <Body>{item.kind === 'Appointment' ? 'Completed' : 'Completed today'}</Body>}
            <Button label={done ? 'Undo completion' : item.kind === 'Medication' ? 'Log as taken' : 'Mark complete'}
              icon={done ? 'arrow-undo-outline' : 'checkmark'} variant={done ? 'secondary' : 'primary'} disabled={store.busy}
              onPress={() => {
                if (!done && item.kind === 'Medication') {
                  Alert.alert('Log as taken?', 'Confirm only if this medication was already taken.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Confirm', onPress: () => { void store.toggleRoutine(item); } },
                  ]);
                } else {
                  void store.toggleRoutine(item);
                }
              }} />
            <Choices>
              <Button label="Set one-time reminder" variant="secondary" disabled={store.busy} onPress={() => onReminder(item)} />
              <Button label="Edit" variant="secondary" disabled={store.busy || Boolean(draft)} onPress={() => setDraft(item)} />
              <Button label="Remove" variant="danger" disabled={store.busy || Boolean(draft)}
                onPress={() => confirmRemove('Remove this routine item?', () => { void store.deleteRoutine(item.id); })} />
            </Choices>
          </Panel>
        );
      }) : !draft && <Body>Add daily tasks, medication records, or appointments to your plan.</Body>}
    </>
  );
}

function dialNumber(phone: string) {
  const clean = phone.trim().replace(/[\s().-]/g, '');
  return /^\+?\d{3,15}$/.test(clean) ? clean : '';
}

export function CareHelp({ store }: { store: CareStore }) {
  const [draft, setDraft] = useState<HelpCard>();
  const [notice, setNotice] = useState('');
  const { help } = store.data;
  function edit(field: keyof HelpCard, value: string) {
    setDraft(current => current && { ...current, [field]: value });
  }

  return draft ? (
    <>
      <LabeledField label="Your name" value={draft.name} onChangeText={name => edit('name', name)} maxLength={100} />
      <LabeledField label="Trusted contact" value={draft.contact} onChangeText={contact => edit('contact', contact)} maxLength={100} />
      <LabeledField label="Contact phone number" value={draft.phone} onChangeText={phone => edit('phone', phone)}
        keyboardType="phone-pad" maxLength={35} />
      <LabeledField label="What should someone helping you know?" value={draft.details} onChangeText={details => edit('details', details)}
        multiline maxLength={1500} />
      {notice && <Notice>{notice}</Notice>}
      <Button label="Save help card" disabled={store.busy} onPress={async () => {
        setNotice('');
        if (draft.phone.trim() && !dialNumber(draft.phone)) {
          setNotice('Enter a valid contact phone number or leave it blank.');
          return;
        }
        if (await store.saveHelp({
          name: draft.name.trim(), contact: draft.contact.trim(), phone: draft.phone.trim(), details: draft.details.trim(),
        })) setDraft(undefined);
      }} />
      <Button label="Cancel" variant="secondary" disabled={store.busy} onPress={() => { setDraft(undefined); setNotice(''); }} />
    </>
  ) : (
    <>
      <Panel>
        {help.name && <Section>{help.name}</Section>}
        {(help.contact || help.phone) && <Body>{[help.contact, help.phone].filter(Boolean).join(' · ')}</Body>}
        {help.details && <Body>{help.details}</Body>}
        {!Object.values(help).some(Boolean) && <Body>Add a trusted contact and details you want to show someone who is helping you.</Body>}
      </Panel>
      {notice && <Notice>{notice}</Notice>}
      {dialNumber(help.phone) && <Button label="Open phone dialer" icon="call-outline" onPress={async () => {
        setNotice('');
        try { await Linking.openURL('tel:' + dialNumber(help.phone)); }
        catch { setNotice('The phone dialer could not open. The saved number is shown above.'); }
      }} />}
      <Button label="Edit help card" variant="secondary" icon="create-outline" onPress={() => { setNotice(''); setDraft(help); }} />
    </>
  );
}

export function CareReport({ data }: { data: CareData }) {
  const [error, setError] = useState('');
  const { notes, completions, activities } = careSummary(data);
  const sections = [
    { label: 'Care notes', rows: notes.map(note => ({ at: note.at, text: note.topic + ' · ' + note.text })) },
    { label: 'Routine completions', rows: completions.map(item => ({ at: item.at, text: item.kind + ' · ' + item.title })) },
    { label: 'Activities', rows: activities.map(item => ({ at: item.at, text: item.name })) },
  ];

  async function share() {
    setError('');
    const message = [
      'Memora care summary · Last 7 days',
      ...sections.flatMap(({ label, rows }) => ['', label,
        ...(rows.length ? rows.map(row => careTimestamp(row.at) + ' · ' + row.text) : ['No entries.'])]),
    ].join('\n');
    try { await Share.share({ title: 'Memora care summary', message }); }
    catch { setError('The share menu could not open. Please try again.'); }
  }
  return (
    <>
      <Body>Last 7 days on this phone</Body>
      <Panel>
        <Body>{notes.length} {notes.length === 1 ? 'care note' : 'care notes'}</Body>
        <Body>{completions.length} {completions.length === 1 ? 'routine completion' : 'routine completions'}</Body>
        <Body>{activities.length} {activities.length === 1 ? 'activity' : 'activities'}</Body>
      </Panel>
      {sections.map(({ label, rows }) => (
        <Panel key={label}><Section>{label}</Section>
          {rows.length ? rows.map((row, index) => (
            <Body key={row.at + '-' + index}>{careTimestamp(row.at)} · {row.text}</Body>
          )) : <Body>No entries.</Body>}
        </Panel>
      ))}
      {error && <Notice>{error}</Notice>}
      <Button label="Share care summary" icon="share-outline" variant="secondary"
        disabled={!(notes.length || completions.length || activities.length)} onPress={share} />
    </>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 21, gap: 10, padding: 15 },
  field: { gap: 6 },
  label: { fontSize: 17, fontWeight: '700' },
});
