import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Image, KeyboardAvoidingView, Linking, Platform, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { inviteFrom } from './shared/useCircle';
import { CircleScreen } from './src/screens/CircleScreen';
import * as Network from 'expo-network';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { inferNote, type Entry, type Kind } from './memory';
import { useLibrary, useReminderResponse, type Draft } from './src/features/library';
import { usePreferences, type AppPreferences } from './src/features/preferences';
import { cancelScheduledReminders } from './src/features/reminders';
import { useProximityRecall } from './src/features/proximity';
import { usePlaces } from './src/features/places';
import { useSafePlace } from './src/features/safePlace';
import { useCare } from './src/features/care';
import { useDictation } from './src/features/voice';
import { discardRecording, useAndroidRecording } from './src/features/recording';
import {
  loadLocalAccount, saveAccountProfile,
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
import { CompassScreen } from './src/screens/Compass';
import { Today } from './src/screens/Today';
import { Care } from './src/screens/care/Care';
import { Button, IconButton, Notice, Title } from './src/ui/controls';
import { LaunchSplash } from './src/ui/LaunchSplash';
import { ProximityPopup } from './src/ui/ProximityPopup';
import { PlacesSettingsCard } from './src/ui/PlacesSettings';
import { TabBar, type Tab } from './src/ui/navigation';
import { ThemeProvider, useTheme } from './src/ui/theme';

type Route = { name: 'tabs' } | { name: 'capture' } | { name: 'editor'; draft: Draft } |
  { name: 'entry'; entry: Entry } | { name: 'settings' } | { name: 'profile' } | { name: 'account' } |
  { name: 'places'; from: 'today' | 'settings' } | { name: 'compass' };
type CaptureAction = 'start' | 'stop';
type SyncStatus = 'offline' | 'needs-consent' | 'syncing' | 'synced' | 'error' | 'wrong-account';

function NeoMemoryApp() {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('Today');
  const [route, setRoute] = useState<Route>({ name: 'tabs' });
  const [launchDone, setLaunchDone] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Kind>();
  const preferences = usePreferences();
  const library = useLibrary(setMessage, preferences.preferences);
  const proximity = useProximityRecall(library.entries, route.name === 'settings');
  const places = usePlaces();
  const safePlace = useSafePlace();
  const care = useCare();
  const [account, setAccount] = useState<LocalAccount>();
  const [circleOpen, setCircleOpen] = useState(false);
  const [invitation, setInvitation] = useState('');
  function clearInvite() {
    setInvitation('');
    void SecureStore.deleteItemAsync('neo.invite').catch(() => {});
  }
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
  const [pendingReminder, setPendingReminder] = useState(false);
  const [capturePhoto, setCapturePhoto] = useState<string>();
  const autoSaveCapture = useRef(false);
  const pendingCaptureStop = useRef(false);
  const lastCaptureUrl = useRef<{ action: CaptureAction; at: number } | undefined>(undefined);
  const scroll = useRef<ScrollView>(null);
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
    if (activeAccount?.user.setup === 'started' || activeAccount?.user.role === 'caregiver') return;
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
      if (accountRef.current?.user.id !== activeAccount.user.id) return;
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
      if (result.message) setSyncMessage(result.message);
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
        : draft.kind === 'Memory' ? { ...inferNote(text), ...(draft.personId && { kind: 'Memory' as const }) } : { title: text };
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
    function receiveUrl(url: string | null) {
      if (!url) return;
      const token = inviteFrom(url);
      if (token && url.startsWith('memora://join')) {
        setInvitation(token); setCircleOpen(true);
        void SecureStore.setItemAsync('neo.invite',token).catch(() => {});
        if (!accountRef.current) setRoute({ name:'account' });
        return;
      }
      const capture = /^memora:\/\/capture\/(start|stop)(?:[?#]|$)/.exec(url);
      if (capture) {
        const action = capture[1] as CaptureAction;
        const now = Date.now();
        if (lastCaptureUrl.current?.action === action && now - lastCaptureUrl.current.at < 900) return;
        lastCaptureUrl.current = { action, at: now };
        setCaptureAction(action);
        return;
      }
      if (/^memora:\/\/reminder(?:[?#]|$)/.test(url)) {
        setTab('Today');
        setPendingReminder(true);
        return;
      }
      if (/^memora:\/\/compass(?:[?#]|$)/.test(url)) {
        setTab('Today');
        setRoute({ name: 'compass' });
      }
    }
    const subscription = Linking.addEventListener('url', event => receiveUrl(event.url));
    void Promise.all([Linking.getInitialURL(), SecureStore.getItemAsync('neo.invite')])
      .then(([url, saved]) => receiveUrl(url || (saved ? 'memora://join?invite=' + saved : null)))
      .catch(() => setMessage('The widget request could not be opened.'));
    return () => subscription.remove();
  }, [setMessage]);

  useEffect(() => {
    if (!pendingReminder || !library.ready) return;
    setPendingReminder(false);
    newDraft('Reminder');
  }, [library.ready, pendingReminder]);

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
  useReminderResponse(library.ready, library.entries, openReminder, () => {
    setTab('Today');
    setRoute({ name: 'compass' });
  });

  async function updateSyncSettings(next: SyncMetadata) {
    await writeSyncMetadata(next);
    syncMetadataRef.current = next;
    setSyncMetadata(next);
  }

  function changePreferences(change: Partial<AppPreferences>) {
    void preferences.update(change).then(() => {
      if (change.reminderNotifications === false) void cancelScheduledReminders();
    });
  }

  function connectAccount() {
    setMessage('');
    setRoute({ name: 'account' });
  }

  function acceptAccount(nextAccount: LocalAccount) {
    setAccount(nextAccount);
    if (nextAccount.user.setup === "started" || invitation) setCircleOpen(true);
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
        'This shares people, phone numbers and memories with your account, website and linked call companion. Items, reminders, photos, and recordings stay on this phone.',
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
      'Photos attached to people and memories will be shared between your phone and your private account. The call companion can import them with separate permission. They will not be public. Photos are personal information; only continue if you want them stored in your cloud account.',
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
      setCircleOpen(false); clearInvite();
      setSyncStatus('offline');
      setSyncMessage(revoked ? '' : 'Signed out on this phone. The server session could not be revoked while offline and will expire automatically.');
      setRoute({ name: 'profile' });
    } catch (signOutError) {
      setMessage(signOutError instanceof Error
        ? `Sign-out could not be completed: ${signOutError.message}`
        : 'Sign-out could not be completed. Please try again.');
    }
  }

  function newDraft(kind: Kind, prefill?: Pick<Draft, 'title' | 'detail' | 'personId'>) {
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
      else if (route.name === 'places' && route.from === 'settings') setRoute({ name: 'settings' });
      else openTab(tab);
      return true;
    });
    return () => subscription.remove();
  }, [inTabs, library.busy, voiceActive, tab, openTab, route]);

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
      ? entry.cloudId && (entry.kind === 'Person' || entry.kind === 'Memory')
        ? { kind: entry.kind, remoteId: entry.cloudId, clientId: entry.id, photoUploaded }
        : remoteMatch && remoteMatch[2] && (entry.kind === 'Person' || entry.kind === 'Memory')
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

  if (account && (circleOpen || account.user.setup === 'started' ||
      (account.user.setup === 'complete' && account.user.role === 'caregiver'))) {
    return <CircleScreen key={account.user.id} account={account} invite={invitation} clearInvite={clearInvite}
      signOut={() => void disconnectAccount()} onHome={profile => {
        const user = { ...account.user, setup:profile.setup, role:profile.role, displayName:profile.name };
        void saveAccountProfile(user).catch(() => setMessage('Could not refresh the local account.'));
        setAccount({...account,user}); setCircleOpen(false); setRoute({name:'profile'});
      }} />;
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
      if (recorder.permissionBlocked) void Linking.openSettings().catch(() => setMessage('Open NeoMemory’s microphone permissions in Settings.'));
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
      <StatusBar
        barStyle={theme.dark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />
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
            <IconButton label={'Back to ' + (route.name === 'places' && route.from === 'settings' ? 'Settings' : tab)} icon="chevron-back"
              disabled={library.busy || voiceActive} onPress={() => {
                if (route.name === 'account') setRoute({ name: 'profile' });
                else if (route.name === 'places' && route.from === 'settings') setRoute({ name: 'settings' });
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
          {!library.ready && <Title>{message ? 'Could not open NeoMemory' : 'Opening NeoMemory…'}</Title>}
          {!!message && <Notice>{message}</Notice>}
          {!library.ready && Boolean(message) && <Button label="Try again" onPress={library.load} />}
          {library.ready && inTabs && tab === 'Today' &&
            <Today entries={library.entries} onOpen={openEntry} onWrite={newDraft} onSpeak={speakNote}
              onPlaces={() => setRoute({ name: 'places', from: 'today' })}
              onGuideHome={() => setRoute({ name: 'compass' })} />}
          {library.ready && inTabs && (tab === 'Find' || tab === 'People') &&
            <Browse peopleOnly={tab === 'People'} entries={library.entries} onOpen={openEntry}
              onAddPerson={() => newDraft('Person')} query={query} setQuery={setQuery}
              filter={filter} setFilter={setFilter} voice={voiceControls} />}
          {library.ready && inTabs && tab === 'Care' &&
            <Care store={care} entries={library.entries} onOpenEntry={openEntry} scrollToTop={scrollToTop}
              onAddPerson={() => newDraft('Person')} onAddMemory={() => newDraft('Memory')}
              onReminder={item => newDraft('Reminder', { title: item.title, detail: item.when })} />}
          {route.name === 'editor' && (
            <Editor entries={library.entries} draft={route.draft} busy={library.busy} voice={voiceControls} onChange={changeDraft}
              preferences={preferences.preferences}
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
            <EntryDetail entry={library.entries.find(item => item.id === route.entry.id) ?? route.entry}
              onAddMemory={() => newDraft('Memory', { title: '', detail: '', personId: route.entry.id })} entries={library.entries} busy={library.busy}
              onOpen={openEntry} onDelete={() => void remove(library.entries.find(item => item.id === route.entry.id) ?? route.entry)} />
          )}
          {route.name === 'settings' && (
            <Settings android={android} onOpenVolumeSettings={() => {
              void Linking.sendIntent('android.settings.ACCESSIBILITY_SETTINGS')
                .catch(() => setMessage('Open Android Settings, then Accessibility, and enable NeoMemory volume shortcut.'));
            }} onSetupOfflineSpeech={() => dictation.openSetup()}
              themeMode={theme.mode}
              onThemeModeChange={next => {
                void theme.setMode(next).catch(() => setMessage('Your appearance preference could not be saved.'));
              }}
              themeError={theme.error}
              proximity={proximity}
              entries={library.entries}
              preferences={preferences}
              onPreferencesChange={changePreferences}
              places={places}
              safePlace={safePlace}
            />
          )}
          {account && (route.name === 'settings' || route.name === 'profile') &&
            <Button label="Care Circle and profile" icon="people-outline" onPress={() => setCircleOpen(true)} />}
          {route.name === 'profile' && (!accountReady || !syncMetadataReady) && (
            <Title>Loading profile…</Title>
          )}
          {route.name === 'profile' && accountReady && syncMetadataReady && (
            <ProfileScreen
              user={account?.user}
              metadata={syncMetadata}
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
          {route.name === 'places' && (
            <>
              <Title>Places</Title>
              <PlacesSettingsCard places={places} entries={library.entries} />
            </>
          )}
          {route.name === 'compass' && (
            <CompassScreen
              safePlace={safePlace.safePlace}
              contacts={care.data?.help.contacts ?? []}
              onOpenSettings={() => setRoute({ name: 'settings' })}
            />
          )}
        </ScrollView>
        {library.ready && inTabs && <TabBar tab={tab} onSelect={openTab} disabled={voiceActive} />}
      </KeyboardAvoidingView>
      {!launchDone && (
        <LaunchSplash
          dark={theme.dark}
          ready={library.ready || Boolean(message)}
          onFinish={() => setLaunchDone(true)}
        />
      )}
      <ProximityPopup popup={proximity.activePopup} onDismiss={proximity.dismissPopup} />
    </SafeAreaView>
  );
}

export default function App() {
  return <SafeAreaProvider><ThemeProvider><NeoMemoryApp /></ThemeProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  frame: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  topBar: { minHeight: 56, paddingHorizontal: 18, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center' },
  logoPlate: { height: 42, justifyContent: 'center' },
  brandLogo: { width: 132, height: 38 },
  topActions: { flexDirection: 'row', gap: 8 },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 28, gap: 16 },
});
