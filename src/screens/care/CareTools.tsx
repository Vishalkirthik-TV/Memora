import { useEffect, useRef, useState } from 'react';
import {
  Alert, Animated, Linking, Platform, Pressable, Share, StyleSheet, Text, Vibration, View,
} from 'react-native';
import {
  careSummary, careTimestamp, careTopics, localDay, makeId, routineKinds,
  type CareData, type CareTopic, type EmergencyContact, type HelpCard, type MedicalInfo,
  type Routine, type RoutineKind, type useCare,
} from '../../features/care';
import { GroupedCard } from '../../components/ui';
import { Body, Button, Choice, Choices, Field, Icon, IconButton, Notice, Section } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { AboutMeCard } from './AboutMeCard';

export type CareStore = ReturnType<typeof useCare> & { data: CareData };

function Panel({ children }: { children: React.ReactNode }) {
  return <GroupedCard contentStyle={styles.panel}>{children}</GroupedCard>;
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

function dialNumber(phone: string) {
  const clean = phone.trim().replace(/[\s().-]/g, '');
  return /^\+?\d{3,15}$/.test(clean) ? clean : '';
}

async function openLink(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
    return '';
  } catch {
    return fallback;
  }
}

function messageBody(help: HelpCard) {
  return [
    `EMERGENCY: ${help.name.trim() || 'I'} may need help.`,
    help.details.trim(),
    help.medical.conditions.trim() ? `Conditions: ${help.medical.conditions.trim()}` : '',
    help.medical.allergies.trim() ? `Allergies: ${help.medical.allergies.trim()}` : '',
    help.medical.medications.trim() ? `Medications: ${help.medical.medications.trim()}` : '',
  ].filter(Boolean).join('\n');
}

function smsUrl(numbers: string[], body: string) {
  const separator = Platform.OS === 'ios' ? '&' : '?';
  return `sms:${numbers.join(',')}${separator}body=${encodeURIComponent(body)}`;
}

function SosButton({ onActivate, disabled, number }: {
  onActivate: () => void;
  disabled?: boolean;
  number: string;
}) {
  const theme = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const fired = useRef(false);

  useEffect(() => () => progress.stopAnimation(), [progress]);

  function begin() {
    if (disabled) return;
    fired.current = false;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 1800,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (!finished || fired.current) return;
      fired.current = true;
      progress.setValue(0);
      Vibration.vibrate(Platform.OS === 'android' ? [0, 80, 60, 80] : 120);
      onActivate();
    });
  }

  function cancel() {
    if (fired.current) return;
    progress.stopAnimation();
    progress.setValue(0);
  }

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Emergency call"
      accessibilityHint="Press and hold for two seconds to open the phone dialer"
      disabled={disabled}
      onPressIn={begin}
      onPressOut={cancel}
      style={({ pressed }) => [styles.sos, {
        backgroundColor: theme.dangerFill,
        opacity: disabled ? 0.45 : pressed ? 0.92 : 1,
      }]}
    >
      <Animated.View style={[styles.sosProgress, { width }]} />
      <View style={styles.sosIcon}>
        <Icon name="call" size={24} color={theme.onAccent} />
      </View>
      <View style={styles.sosCopy}>
        <Text style={[styles.sosTitle, { color: theme.onAccent }]}>Emergency call</Text>
        <Text style={[styles.sosDetail, { color: theme.onAccent }]}>
          Hold for 2 seconds{dialNumber(number) ? ` · ${number}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

function EmergencyCard({ store }: { store: CareStore }) {
  const theme = useTheme();
  const { help } = store.data;
  const [notice, setNotice] = useState('');
  const [numberDraft, setNumberDraft] = useState<string>();
  const usableContacts = help.contacts.filter(contact => dialNumber(contact.phone));

  function callEmergency() {
    const number = dialNumber(help.emergencyNumber);
    if (!number) {
      setNotice('Add a valid emergency number first.');
      return;
    }
    Alert.alert('Call emergency services?', `This opens the phone dialer for ${number}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: `Call ${number}`,
        style: 'destructive',
        onPress: () => {
          void openLink(`tel:${number}`, 'The phone dialer could not open.')
            .then(setNotice);
        },
      },
    ]);
  }

  function messageContacts() {
    if (!usableContacts.length) {
      setNotice('Add a trusted contact with a phone number first.');
      return;
    }
    const numbers = usableContacts.map(contact => dialNumber(contact.phone));
    void openLink(smsUrl(numbers, messageBody(help)), 'The messaging app could not open.')
      .then(setNotice);
  }

  return (
    <Panel>
      <Section>Emergency</Section>
      <SosButton disabled={store.busy} onActivate={callEmergency} number={help.emergencyNumber} />
      <Button
        label="Message trusted contacts"
        icon="chatbubble-ellipses-outline"
        variant="secondary"
        disabled={store.busy}
        onPress={messageContacts}
      />
      {numberDraft === undefined ? (
        <View style={styles.numberRow}>
          <Body>Emergency number · {help.emergencyNumber}</Body>
          <Pressable accessibilityRole="button" onPress={() => setNumberDraft(help.emergencyNumber)}>
            <Text style={[styles.link, { color: theme.accent }]}>Change</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <LabeledField
            label="Emergency number"
            value={numberDraft}
            onChangeText={setNumberDraft}
            keyboardType="phone-pad"
            maxLength={20}
            editable={!store.busy}
          />
          <Choices>
            <Button
              label="Save number"
              disabled={store.busy}
              onPress={async () => {
                if (!dialNumber(numberDraft)) {
                  setNotice('Enter a valid emergency number.');
                  return;
                }
                if (await store.saveHelp({ ...help, emergencyNumber: numberDraft.trim() })) {
                  setNumberDraft(undefined);
                  setNotice('');
                }
              }}
            />
            <Button
              label="Cancel"
              variant="secondary"
              disabled={store.busy}
              onPress={() => { setNumberDraft(undefined); setNotice(''); }}
            />
          </Choices>
        </>
      )}
      {notice && <Notice>{notice}</Notice>}
    </Panel>
  );
}

function ContactsCard({ store }: { store: CareStore }) {
  const theme = useTheme();
  const { help } = store.data;
  const [draft, setDraft] = useState<EmergencyContact>();
  const [notice, setNotice] = useState('');

  function edit(values: Partial<EmergencyContact>) {
    setDraft(current => current && { ...current, ...values });
  }

  async function save() {
    if (!draft) return;
    if (!draft.name.trim()) {
      setNotice('Enter a name for this contact.');
      return;
    }
    if (!dialNumber(draft.phone)) {
      setNotice('Enter a valid phone number.');
      return;
    }
    if (await store.saveContact({
      ...draft,
      name: draft.name.trim(),
      relationship: draft.relationship.trim(),
      phone: draft.phone.trim(),
    })) {
      setDraft(undefined);
      setNotice('');
    }
  }

  return (
    <Panel>
      <Section>Trusted contacts</Section>
      {help.contacts.length ? help.contacts.map(contact => {
        const phone = dialNumber(contact.phone);
        const label = contact.name || 'contact';
        return (
          <View key={contact.id} style={[styles.contact, { borderColor: theme.border }]}>
            <View style={styles.contactCopy}>
              <Text style={[styles.contactName, { color: theme.text }]} numberOfLines={1}>
                {contact.name || 'Trusted contact'}
              </Text>
              <Text style={[styles.contactDetail, { color: theme.muted }]} numberOfLines={1}>
                {[contact.relationship, contact.phone].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <View style={styles.contactActions}>
              {phone ? (
                <IconButton
                  label={`Call ${label}`}
                  icon="call-outline"
                  onPress={() => {
                    void openLink(`tel:${phone}`, 'The phone dialer could not open.').then(setNotice);
                  }}
                />
              ) : null}
              {phone ? (
                <IconButton
                  label={`Message ${label}`}
                  icon="chatbubble-outline"
                  onPress={() => {
                    void openLink(
                      smsUrl([phone], `EMERGENCY: ${help.name.trim() || 'I'} may need help.`),
                      'The messaging app could not open.',
                    ).then(setNotice);
                  }}
                />
              ) : null}
              <IconButton
                label={`Edit ${label}`}
                icon="create-outline"
                onPress={() => { setNotice(''); setDraft(contact); }}
              />
            </View>
          </View>
        );
      }) : <Body>Add the people who should be called if you need help.</Body>}

      {draft ? (
        <>
          <LabeledField label="Name" value={draft.name} onChangeText={name => edit({ name })}
            maxLength={100} editable={!store.busy} />
          <LabeledField label="Relationship (optional)" value={draft.relationship}
            onChangeText={relationship => edit({ relationship })} maxLength={60} editable={!store.busy} />
          <LabeledField label="Phone number" value={draft.phone} onChangeText={phone => edit({ phone })}
            keyboardType="phone-pad" maxLength={35} editable={!store.busy} />
          <Choices>
            <Button label="Save contact" icon="checkmark" disabled={store.busy} onPress={() => void save()} />
            <Button label="Cancel" variant="secondary" disabled={store.busy}
              onPress={() => { setDraft(undefined); setNotice(''); }} />
            <Button label="Remove contact" variant="danger" disabled={store.busy}
              onPress={() => confirmRemove('Remove this trusted contact?', () => {
                void store.deleteContact(draft.id).then(() => setDraft(undefined));
              })} />
          </Choices>
        </>
      ) : (
        <Button
          label="Add trusted contact"
          icon="person-add-outline"
          variant="secondary"
          disabled={store.busy}
          onPress={() => { setNotice(''); setDraft({ id: makeId(), name: '', relationship: '', phone: '' }); }}
        />
      )}
      {notice && <Notice>{notice}</Notice>}
    </Panel>
  );
}

const medicalFields: { key: keyof MedicalInfo; label: string; multiline?: boolean }[] = [
  { key: 'bloodType', label: 'Blood type' },
  { key: 'allergies', label: 'Allergies', multiline: true },
  { key: 'conditions', label: 'Conditions', multiline: true },
  { key: 'medications', label: 'Medications', multiline: true },
  { key: 'notes', label: 'Other notes', multiline: true },
];

function MedicalCard({ store }: { store: CareStore }) {
  const theme = useTheme();
  const { medical } = store.data.help;
  const [draft, setDraft] = useState<MedicalInfo>();
  const hasInfo = Object.values(medical).some(value => value.trim());

  return (
    <Panel>
      <Section>Medical ID</Section>
      {draft ? (
        <>
          {medicalFields.map(field => (
            <LabeledField
              key={field.key}
              label={field.label}
              value={draft[field.key]}
              onChangeText={value => setDraft(current => current && { ...current, [field.key]: value })}
              multiline={field.multiline}
              maxLength={500}
              editable={!store.busy}
            />
          ))}
          <Choices>
            <Button label="Save medical ID" icon="checkmark" disabled={store.busy} onPress={async () => {
              if (await store.saveMedical(draft)) setDraft(undefined);
            }} />
            <Button label="Cancel" variant="secondary" disabled={store.busy}
              onPress={() => setDraft(undefined)} />
          </Choices>
        </>
      ) : (
        <>
          {hasInfo ? medicalFields.filter(field => medical[field.key].trim()).map(field => (
            <View key={field.key} style={styles.medicalRow}>
              <Text style={[styles.medicalLabel, { color: theme.muted }]}>{field.label}</Text>
              <Text style={[styles.medicalValue, { color: theme.text }]}>{medical[field.key]}</Text>
            </View>
          )) : (
            <Body>Add allergies, medications, or conditions so someone helping you knows what matters.</Body>
          )}
          <Button
            label={hasInfo ? 'Edit medical ID' : 'Add medical ID'}
            icon="medkit-outline"
            variant="secondary"
            disabled={store.busy}
            onPress={() => setDraft(medical)}
          />
        </>
      )}
    </Panel>
  );
}

function AboutCard({ store }: { store: CareStore }) {
  const { help } = store.data;
  const [draft, setDraft] = useState<{ name: string; details: string }>();

  return (
    <Panel>
      <Section>Your details</Section>
      {draft ? (
        <>
          <LabeledField label="Your name" value={draft.name}
            onChangeText={name => setDraft(current => current && { ...current, name })}
            maxLength={100} editable={!store.busy} />
          <LabeledField label="What should someone helping you know?" value={draft.details}
            onChangeText={details => setDraft(current => current && { ...current, details })}
            multiline maxLength={1500} editable={!store.busy} />
          <Choices>
            <Button label="Save details" icon="checkmark" disabled={store.busy} onPress={async () => {
              if (await store.saveHelp({ ...help, name: draft.name.trim(), details: draft.details.trim() })) {
                setDraft(undefined);
              }
            }} />
            <Button label="Cancel" variant="secondary" disabled={store.busy}
              onPress={() => setDraft(undefined)} />
          </Choices>
        </>
      ) : (
        <>
          {help.name ? <Section>{help.name}</Section> : null}
          {help.details
            ? <Body>{help.details}</Body>
            : <Body>Tell someone helping you what they should know.</Body>}
          <Button label="Edit details" icon="create-outline" variant="secondary"
            onPress={() => setDraft({ name: help.name, details: help.details })} />
        </>
      )}
    </Panel>
  );
}

export function CareHelp({ store }: { store: CareStore }) {
  return (
    <>
      <EmergencyCard store={store} />
      <ContactsCard store={store} />
      <MedicalCard store={store} />
      <AboutMeCard store={store} />
      <AboutCard store={store} />
    </>
  );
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
      'NeoMemory care summary · Last 7 days',
      ...sections.flatMap(({ label, rows }) => ['', label,
        ...(rows.length ? rows.map(row => careTimestamp(row.at) + ' · ' + row.text) : ['No entries.'])]),
    ].join('\n');
    try { await Share.share({ title: 'NeoMemory care summary', message }); }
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
  panel: { gap: 10, padding: 15 },
  field: { gap: 6 },
  label: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3 },
  sos: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 16,
  },
  sosProgress: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  sosIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  sosCopy: { flex: 1, gap: 2 },
  sosTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  sosDetail: { fontSize: 14, opacity: 0.9 },
  numberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  link: { fontSize: 15, fontWeight: '700' },
  contact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  contactCopy: { flex: 1, gap: 2 },
  contactName: { fontSize: 16, fontWeight: '700' },
  contactDetail: { fontSize: 13 },
  contactActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  medicalRow: { gap: 2 },
  medicalLabel: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  medicalValue: { fontSize: 16, lineHeight: 21 },
});
