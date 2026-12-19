import { useCallback, useEffect, useState } from 'react';
import { AppState, Image, Platform, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { kinds, searchEntries, type Entry, type Kind } from '../../memory';
import { GroupedCard, SegmentedControl, SettingsRow } from '../components/ui';
import type { AppPreferences, PreferencesController } from '../features/preferences';
import type { Draft } from '../features/library';
import type { ProximityController } from '../features/proximity';
import type { PlacesController } from '../features/places';
import {
  buildReminderCopy, plannedReminderTimeFrom, previewReminderNotification, quietHoursEnd,
} from '../features/reminders';
import { Body, Button, Choice, Choices, Field, Icon, Notice, Section, Title, VoiceButton, type VoiceControls } from '../ui/controls';
import { EntryList, entryDate, photoUri } from '../ui/entries';
import { ProximitySettingsCard } from '../ui/ProximitySettings';
import { SafePlaceSettingsCard } from '../ui/SafePlaceSettings';
import type { SafePlaceController } from '../features/safePlace';
import { useTheme, type ThemeMode } from '../ui/theme';
import { AudioClip } from '../ui/AudioClip';

const labels: Record<Kind, [string, string]> = {
  Memory: ['Title', 'What happened? Who was there?'],
  Person: ['Name', 'How do you know them?'],
  Item: ['Item name', 'Where did you leave it?'],
  Reminder: ['What should you remember?', 'Details (optional)'],
};
const delays = [[15, '15 minutes'], [60, '1 hour'], [1440, '24 hours']] as const;

export function Editor({ entries, draft, onChange, onSave, onPhoto, busy, voice, onTranscribe, preferences }: {
  entries: Entry[]; draft: Draft; onChange: (values: Partial<Draft>) => void; onSave: () => void;
  onPhoto: (camera: boolean) => void; busy: boolean; voice: VoiceControls;
  onTranscribe?: () => void; preferences: AppPreferences;
}) {
  const theme = useTheme();
  const disabled = busy || voice.active;
  const [titleLabel, detailLabel] = labels[draft.kind];
  const [picker, setPicker] = useState<'date' | 'time'>();
  const now = Date.now();
  const requested = Math.max(now + 60_000, draft.customDue ?? now + draft.delay * 60_000);
  const planned = plannedReminderTimeFrom(requested, preferences.quietHours);
  const quietDeferred = planned !== requested;
  const reminderPreview = buildReminderCopy(
    draft.title.trim() || 'your reminder',
    draft.detail,
    planned,
    preferences.friendlyReminders,
  );
  const plannedLabel = new Date(planned).toLocaleString([], {
    weekday: 'short', hour: 'numeric', minute: '2-digit',
  });

  function chooseCustomTime() {
    if (draft.customDue !== undefined) {
      setPicker('date');
      return;
    }
    const base = new Date(Date.now() + 2 * 60 * 60 * 1000);
    base.setSeconds(0, 0);
    base.setMinutes(Math.ceil(base.getMinutes() / 5) * 5);
    onChange({ customDue: base.getTime() });
    setPicker('date');
  }

  function handlePicker(event: DateTimePickerEvent, value?: Date) {
    const mode = picker;
    setPicker(undefined);
    if (event.type === 'dismissed' || !value || !mode) return;
    const next = new Date(draft.customDue ?? Date.now());
    if (mode === 'date') {
      next.setFullYear(value.getFullYear(), value.getMonth(), value.getDate());
      onChange({ customDue: next.getTime() });
      setPicker('time');
    } else {
      next.setHours(value.getHours(), value.getMinutes(), 0, 0);
      onChange({ customDue: next.getTime() });
    }
  }
  return (
    <>
      <Title>{'New ' + draft.kind.toLowerCase()}</Title>
      <VoiceButton voice={voice} label="Dictate" disabled={busy} />
      <Choices>
        {kinds.map(kind => <Choice key={kind} label={kind} active={draft.kind === kind}
          disabled={disabled} onPress={() => onChange({ kind })} />)}
      </Choices>
      <View style={styles.formGroup}>
        <Text style={[styles.label, { color: theme.text }]}>{titleLabel}</Text>
        <Field accessibilityLabel={titleLabel} value={draft.title} editable={!disabled}
          onChangeText={title => onChange({ title })} />
      </View>
      <View style={styles.formGroup}>
        <Text style={[styles.label, { color: theme.text }]}>{detailLabel}</Text>
        <Field accessibilityLabel={detailLabel} value={draft.detail} editable={!disabled} multiline
          onChangeText={detail => onChange({ detail })} />
      </View>
      {draft.kind === 'Person' && <View style={styles.formGroup}>
        <Text style={[styles.label, { color: theme.text }]}>Phone with country code</Text>
        <Field accessibilityLabel="Phone with country code" value={draft.phone ?? ''} keyboardType="phone-pad"
          placeholder="+91 98765 43210" editable={!disabled} maxLength={48} onChangeText={phone => onChange({ phone })} />
        <Body>Include the country code to match this person across devices.</Body>
      </View>}
      {draft.kind === 'Memory' && entries.some(item => item.kind === 'Person') && <View style={styles.formGroup}>
        <Section>Who is this about?</Section>
        <Choices>
          {entries.filter(item => item.kind === 'Person').map(person => <Choice key={person.id}
            label={person.title + (person.phone ? ' · ' + person.phone.slice(-4) : '')}
            active={draft.personId === person.id} disabled={disabled}
            onPress={() => onChange({ personId: draft.personId === person.id ? undefined : person.id })} />)}
        </Choices>
        {draft.personId && <Field accessibilityLabel="Helpful cue" value={draft.triggerPhrase ?? ''}
          placeholder="Call cues, e.g. Bruno, dog" editable={!disabled} maxLength={200}
          onChangeText={triggerPhrase => onChange({ triggerPhrase })} />}
      </View>}
      {draft.audioUri && !voice.active && (
        <View style={styles.formGroup}>
          <Section>Voice recording</Section>
          <AudioClip uri={draft.audioUri} disabled={busy} />
          {onTranscribe && !draft.detail && <Button label="Transcribe recording" icon="text-outline" variant="secondary"
            disabled={busy} onPress={onTranscribe} />}
          <Button label="Remove recording" variant="secondary" disabled={busy}
            onPress={() => onChange({ audioUri: undefined })} />
        </View>
      )}
      {draft.kind === 'Reminder' && (
        <View style={styles.formGroup}>
          <Section>Remind me in</Section>
          <Choices>
            {delays.map(([delay, label]) => <Choice key={delay} label={label}
              active={draft.customDue === undefined && draft.delay === delay}
              disabled={disabled} onPress={() => onChange({ delay, customDue: undefined })} />)}
            <Choice label="Custom" active={draft.customDue !== undefined} disabled={disabled}
              onPress={chooseCustomTime} />
          </Choices>
          {draft.customDue !== undefined ? (
            <>
              <Body>
                {new Date(draft.customDue).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
              </Body>
              <Choices>
                <Button label="Change date & time" icon="calendar-outline" variant="secondary"
                  disabled={disabled} onPress={() => setPicker('date')} />
                <Button label="Use a preset" variant="secondary" disabled={disabled}
                  onPress={() => onChange({ customDue: undefined })} />
              </Choices>
            </>
          ) : null}
          {picker ? (
            <DateTimePicker
              value={new Date(draft.customDue ?? Date.now())}
              mode={picker}
              minimumDate={picker === 'date' ? new Date() : undefined}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handlePicker}
            />
          ) : null}
          {!preferences.reminderNotifications ? (
            <Body>Notifications are off in Settings, so this reminder will be saved without an alert.</Body>
          ) : (
            <>
              <Body>
                {quietDeferred
                  ? `Quiet hours are on, so this alert waits until ${plannedLabel} (${quietHoursEnd}:00).`
                  : `Alert at ${plannedLabel}.`}
              </Body>
              <Body>“{reminderPreview.body}”</Body>
            </>
          )}
        </View>
      )}
      <View style={styles.formGroup}>
        <Section>Photo</Section>
        {draft.photo && <Image source={{ uri: draft.photo }} accessibilityLabel="Photo to save"
          style={[styles.photo, { backgroundColor: theme.peach }]} />}
        <Choices>
          <Button label="Take photo" icon="camera-outline" variant="secondary" disabled={disabled} onPress={() => onPhoto(true)} />
          <Button label="Choose photo" icon="images-outline" variant="secondary" disabled={disabled} onPress={() => onPhoto(false)} />
        </Choices>
        {draft.photo && <Button label="Remove photo" variant="secondary" disabled={disabled}
          onPress={() => onChange({ photo: undefined })} />}
      </View>
      <Button label={busy ? 'Please wait…' : 'Save ' + draft.kind.toLowerCase()} icon="checkmark"
        disabled={disabled || !(draft.title.trim() || (draft.kind === 'Memory' && draft.audioUri))} onPress={onSave} />
    </>
  );
}

export function EntryDetail({ onAddMemory, entry, entries, onOpen, onDelete, busy }: {
  onAddMemory: () => void; entry: Entry; entries: Entry[]; onOpen: (entry: Entry) => void; onDelete: () => void; busy: boolean;
}) {
  const theme = useTheme();
  const [confirm, setConfirm] = useState(false);
  const detail = entry.detail === entry.title ? '' : entry.detail;
  const connected = entries.filter(item => item.personId === entry.id || item.id === entry.personId);
  const related = searchEntries(entries.filter(item => item.id !== entry.id && !connected.includes(item)), entry.title).slice(0, 3);

  return (
    <>
      <View style={styles.formGroup}>
        <Body>{entry.kind} · {entryDate(entry)}</Body>
        <Title>{entry.title}</Title>
      </View>
      {entry.photo && <Image source={{ uri: photoUri(entry.photo) }} accessibilityLabel={'Photo for ' + entry.title}
        style={[styles.photo, { backgroundColor: theme.peach }]} />}
      {detail && <Text style={[styles.detail, { color: theme.text }]}>{detail}</Text>}
      {entry.kind === 'Person' && <>
        {entry.phone && <Body>{entry.phone}</Body>}
        {entry.birthday && <Body>Birthday · {entry.birthday}</Body>}
        {entry.conversationStarters?.map((cue, index) => <Body key={index}>{cue}</Body>)}
        <Button label="Add memory" disabled={busy} onPress={onAddMemory} />
      </>}
      {entry.triggerPhrase && <Body>Call cues · {entry.triggerPhrase}</Body>}
      {connected.length > 0 && <View style={styles.formGroup}>
        <Section>{entry.kind === 'Person' ? 'Connected memories' : 'Connected person'}</Section>
        <EntryList entries={connected} onOpen={onOpen} disabled={busy} />
      </View>}
      {entry.audio && <AudioClip uri={photoUri(entry.audio)} disabled={busy} />}
      <Button label="Read aloud" icon="volume-medium-outline" disabled={busy} onPress={async () => {
        await Speech.stop();
        Speech.speak([entry.title, detail].filter(Boolean).join('. '));
      }} />
      {related.length > 0 && <View style={styles.formGroup}>
        <Section>Related entries</Section>
        <EntryList entries={related} onOpen={onOpen} disabled={busy} />
      </View>}
      {entry.isMember ? <Body>Manage this caregiver in your Care Circle.</Body> : confirm ? (
        <>
          <Body>Delete this {entry.kind.toLowerCase()} from NeoMemory?</Body>
          <Button label="Keep entry" variant="secondary" disabled={busy} onPress={() => setConfirm(false)} />
          <Button label="Confirm delete" variant="danger" disabled={busy} onPress={onDelete} />
        </>
      ) : <Button label="Delete entry" icon="trash-outline" variant="danger" disabled={busy} onPress={() => setConfirm(true)} />}
    </>
  );
}

export function Settings({ android, onOpenVolumeSettings, onSetupOfflineSpeech, themeMode, onThemeModeChange, themeError, proximity, entries, preferences, onPreferencesChange, places, safePlace }: {
  android: boolean; onOpenVolumeSettings: () => void; onSetupOfflineSpeech: () => void | Promise<void>;
  themeMode: ThemeMode; onThemeModeChange: (mode: ThemeMode) => void; themeError: string;
  proximity: ProximityController; entries: Entry[];
  preferences: PreferencesController; onPreferencesChange: (change: Partial<AppPreferences>) => void;
  places: PlacesController; safePlace: SafePlaceController;
}) {
  const theme = useTheme();
  const [speechModelStatus, setSpeechModelStatus] = useState<
    'checking' | 'installed' | 'missing' | 'unsupported' | 'unknown'
  >('checking');
  const refreshSpeechModelStatus = useCallback(async () => {
    if (!android || Number(Platform.Version) < 33) {
      setSpeechModelStatus('unsupported');
      return;
    }

    try {
      if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
        setSpeechModelStatus('unsupported');
        return;
      }
      const { installedLocales } = await ExpoSpeechRecognitionModule.getSupportedLocales({});
      const hasEnglishModel = installedLocales.some(locale => /^en(?:[-_]|$)/i.test(locale));
      setSpeechModelStatus(hasEnglishModel ? 'installed' : 'missing');
    } catch {
      setSpeechModelStatus('unknown');
    }
  }, [android]);

  useEffect(() => {
    if (!android) return;
    void refreshSpeechModelStatus();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refreshSpeechModelStatus();
    });
    return () => subscription.remove();
  }, [android, refreshSpeechModelStatus]);

  async function setupSpeechModel() {
    await onSetupOfflineSpeech();
    await refreshSpeechModelStatus();
  }

  const [previewNotice, setPreviewNotice] = useState('');
  async function previewAlert() {
    setPreviewNotice('');
    const sample = entries.find(entry => entry.kind === 'Reminder');
    try {
      await previewReminderNotification(preferences.preferences, sample
        ? { title: sample.title, detail: sample.detail }
        : undefined);
      setPreviewNotice('Preview scheduled. It will appear in about 5 seconds.');
    } catch (error) {
      setPreviewNotice(error instanceof Error ? error.message : 'The preview could not be scheduled.');
    }
  }

  return (
    <>
      <Title>Settings</Title>
      <SafePlaceSettingsCard safePlace={safePlace} places={places} />
      <GroupedCard
        header="Reminders & notifications"
        footer="Only reminders you set send an alert. Friendly wording uses the reminder itself and the time of day; quiet hours hold overnight alerts until 8:00."
        contentStyle={styles.settings}
      >
        <SettingsRow
          leading={<View style={[styles.rowIcon, { backgroundColor: theme.sand }]}>
            <Icon name="notifications-outline" size={19} color={theme.sandText} />
          </View>}
          title="Reminder notifications"
          subtitle="Alert me when a reminder is due"
          switchValue={preferences.preferences.reminderNotifications}
          onSwitchChange={value => onPreferencesChange({ reminderNotifications: value })}
        />
        <SettingsRow
          showDivider
          leading={<View style={[styles.rowIcon, { backgroundColor: theme.blue }]}>
            <Icon name="chatbubble-ellipses-outline" size={19} color={theme.blueText} />
          </View>}
          title="Friendly wording"
          subtitle="Warm, personal messages instead of a generic alert"
          disabled={!preferences.preferences.reminderNotifications}
          switchValue={preferences.preferences.friendlyReminders}
          onSwitchChange={value => onPreferencesChange({ friendlyReminders: value })}
        />
        <SettingsRow
          showDivider
          leading={<View style={[styles.rowIcon, { backgroundColor: theme.lilac }]}>
            <Icon name="moon-outline" size={19} color={theme.lilacText} />
          </View>}
          title="Quiet hours"
          subtitle="Wait until 8:00 for alerts that would arrive 9 pm – 8 am"
          disabled={!preferences.preferences.reminderNotifications}
          switchValue={preferences.preferences.quietHours}
          onSwitchChange={value => onPreferencesChange({ quietHours: value })}
        />
        <Button label="Preview reminder alert" icon="notifications-outline" variant="secondary"
          disabled={!preferences.preferences.reminderNotifications} onPress={() => void previewAlert()} />
        {previewNotice ? <Notice>{previewNotice}</Notice> : null}
        {preferences.error ? <Notice>{preferences.error}</Notice> : null}
      </GroupedCard>
      <ProximitySettingsCard proximity={proximity} entries={entries} />
      <GroupedCard header="Capture the moment" contentStyle={styles.settings}>
        <Body>{android
          ? 'Enable NeoMemory in Android Accessibility settings. From the home screen or NeoMemory, double-press Volume Up to open Capture the moment and start recording. Press Volume Down to stop; take a photo before stopping to add it. Unlock the phone first.'
          : 'The volume-button capture shortcut is available on Android.'}</Body>
        {android && <Button label="Open Accessibility settings" icon="settings-outline" onPress={onOpenVolumeSettings} />}
        {android && <Section>Voice memories</Section>}
        {android && speechModelStatus === 'checking' &&
          <Body>Checking whether the English speech model is installed…</Body>}
        {android && speechModelStatus === 'installed' &&
          <Body>English speech model installed on this device.</Body>}
        {android && speechModelStatus === 'missing' &&
          <Body>Install the offline English speech model to dictate voice memories on this device.</Body>}
        {android && speechModelStatus === 'unsupported' &&
          <Body>On-device speech recognition is not available on this device.</Body>}
        {android && speechModelStatus === 'unknown' &&
          <Body>Could not check whether the offline English speech model is installed.</Body>}
        {android && (speechModelStatus === 'missing' || speechModelStatus === 'unknown') &&
          <Button label={speechModelStatus === 'missing' ? 'Install offline English speech model' : 'Try speech setup'}
            icon="download-outline" variant="secondary" onPress={() => void setupSpeechModel()} />}
      </GroupedCard>
      <GroupedCard
        header="Appearance"
        footer="Choose a comfortable display. System follows your phone’s appearance setting."
        contentStyle={styles.settings}
      >
        <SegmentedControl<ThemeMode>
          accessibilityLabel="Appearance mode"
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={themeMode}
          onChange={onThemeModeChange}
        />
        {themeError ? <Notice>{themeError}</Notice> : null}
      </GroupedCard>
    </>
  );
}

const styles = StyleSheet.create({
  formGroup: { gap: 8 },
  label: { fontSize: 17, fontWeight: '700', flexShrink: 1, letterSpacing: -0.3 },
  photo: { width: '100%', height: 235, borderRadius: 16 },
  detail: { fontSize: 20 },
  settings: { gap: 12, padding: 16 },
  rowIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
});
