import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import * as Network from 'expo-network';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { inferNote, type Entry, type Kind } from './memory';
import { useLibrary, useReminderResponse, type Draft } from './src/features/library';
import { useCare } from './src/features/care';
import { useDictation } from './src/features/voice';
import { discardRecording, useAndroidRecording } from './src/features/recording';
import {
  loadLocalAccount,
  readSyncMetadata,
  signOut as signOutCloud,
  synchronizeEntries,
  writeSyncMetadata,
  type LocalAccount,
  type SyncMetadata,
} from './src/features/cloud';
import { AccountScreen, ProfileScreen } from './src/screens/AccountScreens';
import { Browse } from './src/screens/Browse';
import { CaptureScreen } from './src/screens/CaptureScreen';
import { Editor, EntryDetail, Settings } from './src/screens/EntryScreens';
import { Today } from './src/screens/Today';
import { Care } from './src/screens/care/Care';
import { Button, GlassTargetContext, Icon, IconButton, Notice, Title } from './src/ui/controls';
import { TabBar, type Tab } from './src/ui/navigation';
import { ThemeProvider, useTheme, type ThemeMode } from './src/ui/theme';

type Route = { name: 'tabs' } | { name: 'capture' } | { name: 'editor'; draft: Draft } |
  { name: 'entry'; entry: Entry } | { name: 'settings' } | { name: 'profile' } | { name: 'account' };
type CaptureAction = 'start' | 'stop';
type SyncStatus = 'offline' | 'needs-consent' | 'syncing' | 'synced' | 'error' | 'wrong-account';

function Memora() {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('Today');
  const [route, setRoute] = useState<Route>({ name: 'tabs' });
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Kind>();
  const library = useLibrary(setMessage);
  const care = useCare();
  const [account, setAccount] = useState<LocalAccount>();
  const [accountReady, setAccountReady] = useState(false);
  const [syncMetadata, setSyncMetadata] = useState<SyncMetadata>({
    consented: false, photoConsented: false, syncedClientIds: [],
    photoUploadedClientIds: [], photoSyncedClientIds: [], deleted: [],
  });
  const [syncMetadataReady, setSyncMetadataReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');
  const [syncMessage, setSyncMessage] = useState('');
  const syncRunning = useRef(false);
  const localMutation = useRef(false);
  const accountRef = useRef(account);
  const syncMetadataRef = useRef(syncMetadata);
  const entriesRef = useRef(library.entries);
  const libraryBusyRef = useRef(library.busy);
  const libraryReadyRef = useRef(library.ready);
  accountRef.current = account;
  syncMetadataRef.current = syncMetadata;
  entriesRef.current = library.entries;
  libraryBusyRef.current = library.busy;
  libraryReadyRef.current = library.ready;
  const [captureAction, setCaptureAction] = useState<CaptureAction>();
  const [capturePhoto, setCapturePhoto] = useState<string>();
  const autoSaveCapture = useRef(false);
  const pendingCaptureStop = useRef(false);
  const lastCaptureUrl = useRef<{ action: CaptureAction; at: number } | undefined>(undefined);
  const scroll = useRef<ScrollView>(null);
  const glassTarget = useRef<View>(null);
  const scrollToTop = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);

  useEffect(() => {
    let active = true;
    Promise.all([loadLocalAccount(), readSyncMetadata()])
      .then(([savedAccount, metadata]) => {
        if (!active) return;
        setAccount(savedAccount);
        setSyncMetadata(metadata);
        setSyncStatus(savedAccount
          ? metadata.ownerId && metadata.ownerId !== savedAccount.user.id
            ? 'wrong-account' : metadata.consented ? 'offline' : 'needs-consent'
          : 'offline');
      })
      .catch(loadError => {
        if (active) setMessage(loadError instanceof Error
          ? `Account settings could not be loaded: ${loadError.message}`
          : 'Account settings could not be loaded.');
      })
      .finally(() => {
        if (active) {
          setAccountReady(true);
          setSyncMetadataReady(true);
        }
      });
    return () => { active = false; };
  }, []);

  const runCloudSync = useCallback(async () => {
    const activeAccount = accountRef.current;
    const metadata = syncMetadataRef.current;
    if (!activeAccount || !metadata.consented || !libraryReadyRef.current || libraryBusyRef.current ||
      localMutation.current || syncRunning.current) return;
    if (metadata.ownerId && metadata.ownerId !== activeAccount.user.id) {
      setSyncStatus('wrong-account');
      return;
    }

    syncRunning.current = true;
    setSyncStatus('syncing');
    setSyncMessage('');
    try {
      const result = await synchronizeEntries(activeAccount, entriesRef.current, metadata, async clientId => {
        const latest = syncMetadataRef.current;
        const uploadedIds = new Set(latest.photoUploadedClientIds ?? []);
        uploadedIds.add(clientId);
        const next = { ...latest, photoUploadedClientIds: [...uploadedIds] };
        await writeSyncMetadata(next);
        syncMetadataRef.current = next;
        setSyncMetadata(next);
      });
      const latestMetadata = syncMetadataRef.current;
      const pendingDeletes = latestMetadata.deleted.filter(item =>
        !metadata.deleted.some(sent => JSON.stringify(sent) === JSON.stringify(item)));
      const deletedClientIds = new Set(
        [...metadata.deleted, ...pendingDeletes].flatMap(item => item.clientId ? [item.clientId] : []),
      );
      const nextMetadata: SyncMetadata = {
        ...result.metadata,
        ownerId: activeAccount.user.id,
        consented: true,
        syncedClientIds: [...new Set([...result.metadata.syncedClientIds, ...latestMetadata.syncedClientIds])]
          .filter(id => !deletedClientIds.has(id)),
        photoUploadedClientIds: [...new Set([
          ...(result.metadata.photoUploadedClientIds ?? []),
          ...(latestMetadata.photoUploadedClientIds ?? []),
        ])].filter(id => !deletedClientIds.has(id)),
        photoSyncedClientIds: [...new Set([
          ...(result.metadata.photoSyncedClientIds ?? []),
          ...(latestMetadata.photoSyncedClientIds ?? []),
        ])].filter(id => !deletedClientIds.has(id)),
        deleted: pendingDeletes,
      };
      if (!localMutation.current && !libraryBusyRef.current) {
        await library.replaceFromSync(current => {
          const deletionMatches = (entry: Entry) => nextMetadata.deleted.some(item =>
            item.kind === entry.kind && (
              item.clientId === entry.id ||
              (item.remoteId && entry.id === `cloud-${entry.kind.toLowerCase()}:${item.remoteId}`)
            ));
          const merged = result.entries.filter(entry => !deletionMatches(entry));
          const mergedIds = new Set(merged.map(entry => entry.id));
          for (const entry of current) {
            if (mergedIds.has(entry.id) || deletionMatches(entry)) continue;
            const wasSynced = nextMetadata.syncedClientIds.includes(entry.id);
            if ((entry.kind === 'Person' || entry.kind === 'Memory') && !wasSynced) {
              merged.push(entry);
            } else if (entry.kind !== 'Person' && entry.kind !== 'Memory') {
              merged.push(entry);
            }
          }
          return merged.sort((a, b) => b.createdAt - a.createdAt);
        });
      }
      await writeSyncMetadata(nextMetadata);
      syncMetadataRef.current = nextMetadata;
      setSyncMetadata(nextMetadata);
      setSyncStatus(nextMetadata.deleted.length ? 'error' : 'synced');
      if (nextMetadata.deleted.length) setSyncMessage('Some new changes are still waiting to sync.');
    } catch (syncError) {
      setSyncStatus('error');
      setSyncMessage(syncError instanceof Error ? syncError.message : 'Sync could not finish. Please try again.');
    } finally {
      syncRunning.current = false;
    }
  }, [library.replaceFromSync]);

  useEffect(() => {
    if (!account || !syncMetadataReady || !library.ready || !syncMetadata.consented ||
      (syncMetadata.ownerId && syncMetadata.ownerId !== account.user.id)) return;
    let active = true;
    const checkConnection = async () => {
      try {
        const network = await Network.getNetworkStateAsync();
        if (active && network.isConnected && network.isInternetReachable !== false) void runCloudSync();
      } catch {
        if (active) {
          setSyncStatus('error');
          setSyncMessage('Internet connection status could not be checked. Try sync again from Profile.');
        }
      }
    };
    const networkSubscription = Network.addNetworkStateListener(state => {
      if (state.isConnected && state.isInternetReachable !== false) void runCloudSync();
    });
    const appStateSubscription = AppState.addEventListener('change', state => {
      if (state === 'active') void checkConnection();
    });
    void checkConnection();
    return () => {
      active = false;
      networkSubscription.remove();
      appStateSubscription.remove();
    };
  }, [account?.user.id, library.busy, library.entries.length, library.ready, syncMetadata.consented,
    syncMetadata.ownerId, syncMetadataReady, runCloudSync]);

  function changeDraft(values: Partial<Draft>) {
    setRoute(current => current.name === 'editor'
      ? { name: 'editor', draft: { ...current.draft, ...values } } : current);
  }

  const dictation = useDictation((mode, text, audioUri) => {
    if (autoSaveCapture.current && audioUri) {
      const note = text.trim() ? inferNote(text) : { kind: 'Memory' as const, title: 'Voice note', detail: '' };
      const draft: Draft = { ...note, audioUri, photo: capturePhoto, delay: 60 };
      void (async () => {
        localMutation.current = true;
        let saved: Entry | undefined;
        try {
          saved = await library.save(draft);
        } finally {
          localMutation.current = false;
        }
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

  async function updateSyncSettings(next: SyncMetadata) {
    await writeSyncMetadata(next);
    syncMetadataRef.current = next;
    setSyncMetadata(next);
  }

  function connectAccount() {
    setMessage('');
    setRoute({ name: 'account' });
  }

  function acceptAccount(nextAccount: LocalAccount) {
    setAccount(nextAccount);
    setSyncStatus(syncMetadataRef.current.ownerId && syncMetadataRef.current.ownerId !== nextAccount.user.id
      ? 'wrong-account'
      : syncMetadataRef.current.consented ? 'offline' : 'needs-consent');
    setSyncMessage('');
    setRoute({ name: 'profile' });
  }

  async function requestSync() {
    const activeAccount = accountRef.current;
    if (!activeAccount) {
      connectAccount();
      return;
    }
    const current = syncMetadataRef.current;
    if (current.ownerId && current.ownerId !== activeAccount.user.id) {
      setSyncStatus('wrong-account');
      return;
    }
    if (!current.consented) {
      Alert.alert(
        'Sync people and memories?',
        'This uploads the people and memories saved on this phone to your account so they can appear on the website. Items, reminders, photos, and recordings stay on this phone.',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'Sync my details',
            onPress: () => {
              const next: SyncMetadata = { ...current, ownerId: activeAccount.user.id, consented: true };
              void updateSyncSettings(next)
                .then(() => { setSyncStatus('syncing'); void runCloudSync(); })
                .catch(() => {
                  setSyncStatus('error');
                  setSyncMessage('Your sync choice could not be saved on this phone.');
                });
            },
          },
        ],
      );
      return;
    }
    void runCloudSync();
  }

  function enablePhotoSync() {
    const activeAccount = accountRef.current;
    if (!activeAccount) {
      connectAccount();
      return;
    }
    if (syncMetadataRef.current.photoConsented) {
      void runCloudSync();
      return;
    }
    Alert.alert(
      'Sync photos privately?',
      'Photos attached to people and memories will be uploaded to private Cloudflare storage and shown on your website when signed in. They will not be public. Photos are personal information; only continue if you want them stored in your cloud account.',
      [
        { text: 'Keep photos on this phone', style: 'cancel' },
        {
          text: 'Enable photo sync',
          onPress: () => {
            const next: SyncMetadata = { ...syncMetadataRef.current, photoConsented: true };
            void updateSyncSettings(next)
              .then(() => { if (next.consented) void runCloudSync(); })
              .catch(() => {
                setSyncStatus('error');
                setSyncMessage('Your photo sync choice could not be saved on this phone.');
              });
          },
        },
      ],
    );
  }

  async function disconnectAccount() {
    const activeAccount = accountRef.current;
    if (!activeAccount) return;
    try {
      const revoked = await signOutCloud(activeAccount);
      setAccount(undefined);
      setSyncStatus('offline');
      setSyncMessage(revoked ? '' : 'Signed out on this phone. The server session could not be revoked while offline and will expire automatically.');
      setRoute({ name: 'profile' });
    } catch (signOutError) {
      setMessage(signOutError instanceof Error
        ? `Sign-out could not be completed: ${signOutError.message}`
        : 'Sign-out could not be completed. Please try again.');
    }
  }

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
      if (library.busy || voiceActive) return true;
      if (route.name === 'account') setRoute({ name: 'profile' });
      else openTab(tab);
      return true;
    });
    return () => subscription.remove();
  }, [inTabs, library.busy, voiceActive, tab, openTab, route.name]);

  async function save(draft: Draft) {
    localMutation.current = true;
    let saved: Entry | undefined;
    try {
      saved = await library.save(draft);
    } finally {
      localMutation.current = false;
    }
    if (!saved) return;
    discardRecording(draft.photo);
    openTab(saved.kind === 'Person' ? 'People' : 'Today');
    setMessage(saved.kind === 'Reminder' ? 'Reminder scheduled.' : 'Saved.');
  }

  async function remove(entry: Entry) {
    const metadata = syncMetadataRef.current;
    const activeAccount = accountRef.current;
    const remoteMatch = entry.id.match(/^cloud-(person|memory):([0-9a-f-]{36})$/i);
    const syncedLocally = metadata.syncedClientIds.includes(entry.id);
    const photoUploaded = metadata.photoUploadedClientIds?.includes(entry.id) ||
      metadata.photoSyncedClientIds?.includes(entry.id) || false;
    const ownsLocalSync = metadata.consented && metadata.ownerId &&
      (!activeAccount || metadata.ownerId === activeAccount.user.id);
    const deleted = ownsLocalSync
      ? remoteMatch && remoteMatch[2] && (entry.kind === 'Person' || entry.kind === 'Memory')
        ? { kind: entry.kind, remoteId: remoteMatch[2] }
        : (syncedLocally || photoUploaded) && (entry.kind === 'Person' || entry.kind === 'Memory')
          ? { kind: entry.kind, clientId: entry.id, photoUploaded }
          : undefined
      : undefined;

    localMutation.current = true;
    try {
      if (deleted) {
        await updateSyncSettings({
          ...metadata,
          deleted: [...metadata.deleted, deleted],
          photoUploadedClientIds: (metadata.photoUploadedClientIds ?? []).filter(id => id !== entry.id),
          photoSyncedClientIds: (metadata.photoSyncedClientIds ?? []).filter(id => id !== entry.id),
        });
      }
      if (await library.remove(entry)) {
        openTab(tab);
        setMessage('Entry deleted.');
      } else if (deleted) {
        const latest = syncMetadataRef.current;
        await updateSyncSettings({
          ...latest,
          deleted: latest.deleted.filter(item => JSON.stringify(item) !== JSON.stringify(deleted)),
          photoSyncedClientIds: photoUploaded
            ? [...new Set([...(latest.photoSyncedClientIds ?? []), entry.id])]
            : latest.photoSyncedClientIds,
          photoUploadedClientIds: photoUploaded
            ? [...new Set([...(latest.photoUploadedClientIds ?? []), entry.id])]
            : latest.photoUploadedClientIds,
        });
      }
    } catch (deleteError) {
      setMessage(deleteError instanceof Error
        ? `Entry could not be deleted or queued for sync: ${deleteError.message}`
        : 'Entry could not be deleted or queued for sync.');
    } finally {
      localMutation.current = false;
    }
    if (deleted) void runCloudSync();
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
      <BlurTargetView ref={glassTarget} pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }]}>
        <View style={[styles.ambientOrb, styles.ambientOrbWarm, { backgroundColor: theme.glassGlow }]} />
        <View style={[styles.ambientOrb, styles.ambientOrbCool, { backgroundColor: theme.glassGlowCool }]} />
      </BlurTargetView>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      <GlassTargetContext.Provider value={glassTarget}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.frame}>
        <View style={styles.topBar}>
          {inTabs ? (
            <View style={styles.logoPlate}>
              <Image source={theme.dark
                ? require('./assets/neomemory-logo-dark.png')
                : require('./assets/neomemory-logo.png')} style={styles.brandLogo}
                resizeMode="contain" accessibilityLabel="NeoMemory" />
            </View>
          ) : (
            <IconButton label={'Back to ' + tab} icon="chevron-back"
              disabled={library.busy || voiceActive} onPress={() => {
                if (route.name === 'account') setRoute({ name: 'profile' });
                else openTab(tab);
              }} />
          )}
          {library.ready && inTabs && !voiceActive && (
            <View style={styles.topActions}>
              <IconButton label="Profile" icon="person-circle-outline" onPress={() => {
                setMessage('');
                setRoute({ name: 'profile' });
              }} />
              <IconButton label="Settings" icon="settings-outline" onPress={() => {
                setMessage('');
                setRoute({ name: 'settings' });
              }} />
            </View>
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
              themeMode={theme.mode}
              onThemeModeChange={next => {
                void theme.setMode(next).catch(() => setMessage('Your appearance preference could not be saved.'));
              }}
              themeError={theme.error}
            />
          )}
          {route.name === 'profile' && (!accountReady || !syncMetadataReady) && (
            <Title>Loading profile…</Title>
          )}
          {route.name === 'profile' && accountReady && syncMetadataReady && (
            <ProfileScreen
              user={account?.user}
              metadata={syncMetadata}
              hasLocalPhotos={library.entries.some(entry =>
                (entry.kind === 'Person' || entry.kind === 'Memory') && Boolean(entry.photo))}
              photosConsented={syncMetadata.photoConsented ?? false}
              status={account && syncMetadata.ownerId && syncMetadata.ownerId !== account.user.id
                ? 'wrong-account'
                : account && !syncMetadata.consented ? 'needs-consent' : syncStatus}
              message={syncMessage}
              busy={syncStatus === 'syncing'}
              onConnect={connectAccount}
              onEnablePhotoSync={enablePhotoSync}
              onSync={() => void requestSync()}
              onSignOut={() => void disconnectAccount()}
            />
          )}
          {route.name === 'account' && (
            <AccountScreen onAuthenticated={acceptAccount} onOffline={() => openTab(tab)} />
          )}
        </ScrollView>
        {library.ready && inTabs && <TabBar tab={tab} onSelect={openTab} disabled={voiceActive} />}
      </KeyboardAvoidingView>
      </GlassTargetContext.Provider>
    </SafeAreaView>
  );
}

export default function App() {
  return <SafeAreaProvider><ThemeProvider><Memora /></ThemeProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  ambientOrb: { position: 'absolute', borderRadius: 999 },
  ambientOrbWarm: { width: 280, height: 280, top: 80, right: -135 },
  ambientOrbCool: { width: 240, height: 240, left: -135, bottom: 110 },
  frame: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  topBar: { minHeight: 65, paddingHorizontal: 20, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center' },
  logoPlate: { height: 48, justifyContent: 'center' },
  brandLogo: { width: 150, height: 45 },
  topActions: { flexDirection: 'row', gap: 8 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 15 },
});
