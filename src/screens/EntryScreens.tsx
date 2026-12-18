import { useCallback, useEffect, useState } from 'react';
import { AppState, Image, Platform, StyleSheet, Text, View } from 'react-native';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { kinds, searchEntries, type Entry, type Kind } from '../../memory';
import { GroupedCard, SegmentedControl } from '../components/ui';
import type { Draft } from '../features/library';
import type { ProximityController } from '../features/proximity';
import { Body, Button, Choice, Choices, Field, Notice, Section, Title, VoiceButton, type VoiceControls } from '../ui/controls';
import { EntryList, entryDate, photoUri } from '../ui/entries';
import { ProximitySettingsCard } from '../ui/ProximitySettings';
import { useTheme, type ThemeMode } from '../ui/theme';
import { AudioClip } from '../ui/AudioClip';

const labels: Record<Kind, [string, string]> = {
  Memory: ['Title', 'What happened? Who was there?'],
  Person: ['Name', 'How do you know them?'],
  Item: ['Item name', 'Where did you leave it?'],
  Reminder: ['What should you remember?', 'Details (optional)'],
};
const delays = [[15, '15 minutes'], [60, '1 hour'], [1440, '24 hours']] as const;

export function Editor({ draft, onChange, onSave, onPhoto, busy, voice, onTranscribe }: {
  draft: Draft; onChange: (values: Partial<Draft>) => void; onSave: () => void;
  onPhoto: (camera: boolean) => void; busy: boolean; voice: VoiceControls;
  onTranscribe?: () => void;
}) {
  const theme = useTheme();
  const disabled = busy || voice.active;
  const [titleLabel, detailLabel] = labels[draft.kind];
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
          <Choices>{delays.map(([delay, label]) => <Choice key={delay} label={label} active={draft.delay === delay}
            disabled={disabled} onPress={() => onChange({ delay })} />)}</Choices>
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

export function EntryDetail({ entry, entries, onOpen, onDelete, busy }: {
  entry: Entry; entries: Entry[]; onOpen: (entry: Entry) => void; onDelete: () => void; busy: boolean;
}) {
  const theme = useTheme();
  const [confirm, setConfirm] = useState(false);
  const detail = entry.detail === entry.title ? '' : entry.detail;
  const related = searchEntries(entries.filter(item => item.id !== entry.id), entry.title).slice(0, 3);

  return (
    <>
      <View style={styles.formGroup}>
        <Body>{entry.kind} · {entryDate(entry)}</Body>
        <Title>{entry.title}</Title>
      </View>
      {entry.photo && <Image source={{ uri: photoUri(entry.photo) }} accessibilityLabel={'Photo for ' + entry.title}
        style={[styles.photo, { backgroundColor: theme.peach }]} />}
      {detail && <Text style={[styles.detail, { color: theme.text }]}>{detail}</Text>}
      {entry.audio && <AudioClip uri={photoUri(entry.audio)} disabled={busy} />}
      <Button label="Read aloud" icon="volume-medium-outline" disabled={busy} onPress={async () => {
        await Speech.stop();
        Speech.speak([entry.title, detail].filter(Boolean).join('. '));
      }} />
      {related.length > 0 && <View style={styles.formGroup}>
        <Section>Related entries</Section>
        <EntryList entries={related} onOpen={onOpen} disabled={busy} />
      </View>}
      {confirm ? (
        <>
          <Body>Delete this {entry.kind.toLowerCase()} from Memora?</Body>
          <Button label="Keep entry" variant="secondary" disabled={busy} onPress={() => setConfirm(false)} />
          <Button label="Confirm delete" variant="danger" disabled={busy} onPress={onDelete} />
        </>
      ) : <Button label="Delete entry" icon="trash-outline" variant="danger" disabled={busy} onPress={() => setConfirm(true)} />}
    </>
  );
}

export function Settings({ android, onOpenVolumeSettings, onSetupOfflineSpeech, themeMode, onThemeModeChange, themeError, proximity, entries }: {
  android: boolean; onOpenVolumeSettings: () => void; onSetupOfflineSpeech: () => void | Promise<void>;
  themeMode: ThemeMode; onThemeModeChange: (mode: ThemeMode) => void; themeError: string;
  proximity: ProximityController; entries: Entry[];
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

  return (
    <>
      <Title>Settings</Title>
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
      <GroupedCard header="Capture the moment" contentStyle={styles.settings}>
        <Body>{android
          ? 'Enable Memora in Android Accessibility settings. From the home screen or Memora, double-press Volume Up to open Capture the moment and start recording. Press Volume Down to stop; take a photo before stopping to add it. Unlock the phone first.'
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
      <ProximitySettingsCard proximity={proximity} entries={entries} />
    </>
  );
}

const styles = StyleSheet.create({
  formGroup: { gap: 8 },
  label: { fontSize: 17, fontWeight: '700', flexShrink: 1, letterSpacing: -0.3 },
  photo: { width: '100%', height: 235, borderRadius: 16 },
  detail: { fontSize: 20 },
  settings: { gap: 12, padding: 16 },
});
