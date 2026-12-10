import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Linking, Platform, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { inferNote, type Entry, type Kind } from './memory';
import { useLibrary, useReminderResponse, type Draft } from './src/features/library';
import { useCare } from './src/features/care';
import { useDictation } from './src/features/voice';
import { discardRecording, useAndroidRecording } from './src/features/recording';
import { Browse } from './src/screens/Browse';
import { CaptureScreen } from './src/screens/CaptureScreen';
import { Editor, EntryDetail, Settings } from './src/screens/EntryScreens';
import { Today } from './src/screens/Today';
import { Care } from './src/screens/care/Care';
import { Button, Icon, IconButton, Notice, Title } from './src/ui/controls';
import { TabBar, type Tab } from './src/ui/navigation';
import { ThemeProvider, useTheme } from './src/ui/theme';

type Route = { name: 'tabs' } | { name: 'capture' } | { name: 'editor'; draft: Draft } |
  { name: 'entry'; entry: Entry } | { name: 'settings' };
type CaptureAction = 'start' | 'stop';

function Memora() {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('Today');
  const [route, setRoute] = useState<Route>({ name: 'tabs' });
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Kind>();
  const library = useLibrary(setMessage);
  const care = useCare();
  const [captureAction, setCaptureAction] = useState<CaptureAction>();
  const [capturePhoto, setCapturePhoto] = useState<string>();
  const autoSaveCapture = useRef(false);
  const pendingCaptureStop = useRef(false);
  const lastCaptureUrl = useRef<{ action: CaptureAction; at: number } | undefined>(undefined);
  const scroll = useRef<ScrollView>(null);
  const scrollToTop = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);

  function changeDraft(values: Partial<Draft>) {
    setRoute(current => current.name === 'editor'
      ? { name: 'editor', draft: { ...current.draft, ...values } } : current);
  }

  const dictation = useDictation((mode, text, audioUri) => {
    if (autoSaveCapture.current && audioUri) {
      const note = text.trim() ? inferNote(text) : { kind: 'Memory' as const, title: 'Voice note', detail: '' };
      const draft: Draft = { ...note, audioUri, photo: capturePhoto, delay: 60 };
      void (async () => {
        const saved = await library.save(draft);
        autoSaveCapture.current = false;
        if (saved) {
          discardRecording(audioUri);
          discardRecording(capturePhoto);
          setCapturePhoto(undefined);
          setRoute({ name: 'entry', entry: saved });
          setMessage(text.trim()
            ? 'Moment saved with its recording and transcript.'
            : 'Moment saved with its recording. Offline speech recognition was unavailable, so no transcript was added.');
        } else {
          setRoute({ name: 'editor', draft });
        }
      })();
      return;
    }
    if (mode === 'find') {
      setQuery(text);
      return;
    }
    setRoute(current => {
      if (current.name !== 'editor') return current;
      const { draft } = current;
      const update = draft.title || draft.detail
        ? { detail: [draft.detail, text].filter(Boolean).join('\n') }
        : draft.kind === 'Memory' ? inferNote(text) : { title: text };
      return { name: 'editor', draft: { ...draft, ...update } };
    });
  }, setMessage);
  const android = Platform.OS === 'android';
  const recorder = useAndroidRecording(uri => {
    if (autoSaveCapture.current) {
      void dictation.listen('note', uri);
      return;
    }
    changeDraft({ audioUri: uri });
    void dictation.listen('note', uri);
  }, setMessage);
  const voiceActive = dictation.active || recorder.active;
  const draftAudio = route.name === 'editor' ? route.draft.audioUri : undefined;
  useEffect(() => () => discardRecording(draftAudio), [draftAudio]);
  const voiceActiveRef = useRef(voiceActive);
  voiceActiveRef.current = voiceActive;

  useEffect(() => {
    function receiveCaptureUrl(url: string | null) {
      const match = url && /^memora:\/\/capture\/(start|stop)(?:[?#]|$)/.exec(url);
      if (!match) return;
      const action = match[1] as CaptureAction;
      const now = Date.now();
      if (lastCaptureUrl.current?.action === action && now - lastCaptureUrl.current.at < 900) return;
      lastCaptureUrl.current = { action, at: now };
      setCaptureAction(action);
    }
    const subscription = Linking.addEventListener('url', event => receiveCaptureUrl(event.url));
    void Linking.getInitialURL().then(receiveCaptureUrl)
      .catch(() => setMessage('The volume-button capture request could not be opened.'));
    return () => subscription.remove();
  }, [setMessage]);

  useEffect(() => {
    if (!library.ready || !captureAction) return;
    setCaptureAction(undefined);
    if (captureAction === 'start') {
      if (voiceActiveRef.current || library.busy) return;
      autoSaveCapture.current = true;
      if (capturePhoto) discardRecording(capturePhoto);
      setCapturePhoto(undefined);
      setRoute({ name: 'capture' });
      void recorder.start();
    } else if (autoSaveCapture.current) {
      if (recorder.recording) void recorder.stop();
      else if (recorder.active) pendingCaptureStop.current = true;
    }
  }, [captureAction, library.busy, library.ready, recorder.active, recorder.recording, recorder.start, recorder.stop]);

  useEffect(() => {
    if (!recorder.recording || !pendingCaptureStop.current) return;
    pendingCaptureStop.current = false;
    void recorder.stop();
  }, [recorder.recording, recorder.stop]);

  useEffect(() => {
    if (route.name === 'capture' && autoSaveCapture.current && !recorder.active && !dictation.active) {
      autoSaveCapture.current = false;
    }
  }, [dictation.active, recorder.active, route.name]);

  const openTab = useCallback((next: Tab) => {
    setMessage('');
    setRoute({ name: 'tabs' });
    setTab(next);
  }, []);

  const openEntry = useCallback((entry: Entry) => {
    setMessage('');
    setRoute({ name: 'entry', entry });
  }, []);

  const openReminder = useCallback((entry: Entry) => {
    if (voiceActiveRef.current) return;
    setTab('Today');
    openEntry(entry);
  }, [openEntry]);
  useReminderResponse(library.ready, library.entries, openReminder);

  function newDraft(kind: Kind, prefill?: Pick<Draft, 'title' | 'detail'>) {
    setMessage('');
    setRoute({ name: 'editor', draft: { kind, title: '', detail: '', delay: 60, ...prefill } });
  }

  function speakNote() {
    newDraft('Memory');
    if (android) void recorder.start();
    else void dictation.listen('note');
  }

  const inTabs = route.name === 'tabs';
  useEffect(() => {
    if (inTabs) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!library.busy && !voiceActive) openTab(tab);
      return true;
    });
    return () => subscription.remove();
  }, [inTabs, library.busy, voiceActive, tab, openTab]);

  async function save(draft: Draft) {
    const saved = await library.save(draft);
    if (!saved) return;
    discardRecording(draft.photo);
    openTab(saved.kind === 'Person' ? 'People' : 'Today');
    setMessage(saved.kind === 'Reminder' ? 'Reminder scheduled.' : 'Saved.');
  }

  async function remove(entry: Entry) {
    if (await library.remove(entry)) {
      openTab(tab);
      setMessage('Entry deleted.');
    }
  }

  const mode = route.name === 'editor' ? 'note' : 'find';
  const voiceControls = {
    active: voiceActive,
    enabled: !voiceActive || recorder.recording || dictation.listening,
    heard: recorder.active ? recorder.label : dictation.heard || (draftAudio && dictation.active ? 'Transcribing on this phone…' : ''),
    actionLabel: recorder.recording ? 'Stop recording' : recorder.active ? 'Preparing voice note…' :
      dictation.active && !dictation.listening ? 'Processing speech…' : undefined,
    announceStatus: !recorder.recording,
    setupLabel: !voiceActive && (dictation.setup || recorder.permissionBlocked)
      ? recorder.permissionBlocked || dictation.setup === 'settings' ? 'Open phone settings' : 'Set up offline English'
      : undefined,
    onSetup: () => {
      if (recorder.permissionBlocked) void Linking.openSettings().catch(() => setMessage('Open Memora’s microphone permissions in Settings.'));
      else void dictation.openSetup();
    },
    onPress: () => {
      if (recorder.active) void recorder.stop();
      else if (dictation.active) dictation.stop();
      else if (android && mode === 'note') void recorder.start();
      else void dictation.listen(mode);
    },
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.frame}>
        <View style={styles.topBar}>
          {inTabs ? (
            <View style={styles.brand}>
              <View style={[styles.mark, { backgroundColor: theme.sage }]}>
                <Icon name="leaf-outline" size={21} color={theme.sageText} />
              </View>
              <Text style={[styles.wordmark, { color: theme.text }]}>Memora</Text>
            </View>
          ) : (
            <IconButton label={'Back to ' + tab} icon="chevron-back"
              disabled={library.busy || voiceActive} onPress={() => openTab(tab)} />
          )}
          {library.ready && inTabs && !voiceActive && (
            <IconButton label="Settings" icon="settings-outline" onPress={() => {
              setMessage('');
              setRoute({ name: 'settings' });
            }} />
          )}
        </View>

        <ScrollView ref={scroll} key={route.name === 'entry' ? route.entry.id : inTabs ? tab : route.name}
          contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          {!library.ready && <Title>{message ? 'Could not open Memora' : 'Opening Memora…'}</Title>}
          {!!message && <Notice>{message}</Notice>}
          {!library.ready && Boolean(message) && <Button label="Try again" onPress={library.load} />}
          {library.ready && inTabs && tab === 'Today' &&
            <Today entries={library.entries} onOpen={openEntry} onWrite={newDraft} onSpeak={speakNote} />}
          {library.ready && inTabs && (tab === 'Find' || tab === 'People') &&
            <Browse peopleOnly={tab === 'People'} entries={library.entries} onOpen={openEntry}
              onAddPerson={() => newDraft('Person')} query={query} setQuery={setQuery}
              filter={filter} setFilter={setFilter} voice={voiceControls} />}
          {library.ready && inTabs && tab === 'Care' &&
            <Care store={care} entries={library.entries} onOpenEntry={openEntry} scrollToTop={scrollToTop}
              onAddPerson={() => newDraft('Person')} onAddMemory={() => newDraft('Memory')}
              onReminder={item => newDraft('Reminder', { title: item.title, detail: item.when })} />}
          {route.name === 'editor' && (
            <Editor draft={route.draft} busy={library.busy} voice={voiceControls} onChange={changeDraft}
              onTranscribe={draftAudio && android ? () => void dictation.listen('note', draftAudio) : undefined}
              onSave={() => void save(route.draft)} onPhoto={async camera => {
                const photo = await library.pickPhoto(camera);
                if (photo) changeDraft({ photo });
              }} />
          )}
          {route.name === 'capture' && (
            <CaptureScreen recording={recorder.recording} active={recorder.active || dictation.active}
              status={recorder.label} busy={library.busy} photo={capturePhoto} onPhoto={uri => {
                if (capturePhoto) discardRecording(capturePhoto);
                setCapturePhoto(uri);
              }} onStart={() => {
                autoSaveCapture.current = true;
                void recorder.start();
              }} onStop={() => void recorder.stop()} />
          )}
          {route.name === 'entry' && (
            <EntryDetail entry={route.entry} entries={library.entries} busy={library.busy}
              onOpen={openEntry} onDelete={() => void remove(route.entry)} />
          )}
          {route.name === 'settings' && (
            <Settings android={android} onOpenVolumeSettings={() => {
              void Linking.sendIntent('android.settings.ACCESSIBILITY_SETTINGS')
                .catch(() => setMessage('Open Android Settings, then Accessibility, and enable Memora volume shortcut.'));
            }} onSetupOfflineSpeech={() => dictation.openSetup()}
            />
          )}
        </ScrollView>
        {library.ready && inTabs && <TabBar tab={tab} onSelect={openTab} disabled={voiceActive} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export default function App() {
  return <SafeAreaProvider><ThemeProvider><Memora /></ThemeProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  frame: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  topBar: { minHeight: 65, paddingHorizontal: 20, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  mark: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontSize: 19, fontWeight: '700', letterSpacing: -0.4 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 15 },
});
