import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  GroupedCard,
  SegmentedControl,
  TactileTopBevel,
  getTactileShadow,
} from '../components/ui';
import type { CloudUser, LocalAccount, SyncMetadata } from '../features/cloud';
import { authenticate } from '../features/cloud';
import { Body, Button, Field, Notice, Section, Title } from '../ui/controls';
import { useTheme } from '../ui/theme';

type AuthMode = 'login' | 'register';
type SyncStatus =
  | 'offline'
  | 'needs-consent'
  | 'syncing'
  | 'synced'
  | 'error'
  | 'wrong-account';

export function AccountScreen({
  onAuthenticated,
  onOffline,
}: {
  onAuthenticated: (account: LocalAccount) => void;
  onOffline: () => void;
}) {
  const theme = useTheme();
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cloudConsent, setCloudConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError('');
    if (mode === 'register' && !cloudConsent) {
      setError('Please confirm how your saved details will be stored.');
      return;
    }
    if (mode === 'register' && password.length < 12) {
      setError('Use at least 12 characters for your password.');
      return;
    }

    setBusy(true);
    try {
      const account = await authenticate(mode, { displayName, email, password });
      onAuthenticated(account);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Sign-in could not be completed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <Text style={[styles.eyebrow, { color: theme.accent }]}>
          YOUR SPACE, YOUR WAY
        </Text>
        <Title>
          {mode === 'login' ? 'Welcome back.' : 'Create your account.'}
        </Title>
        <Body>
          {mode === 'login'
            ? 'Sign in to keep your people and memories available across your devices.'
            : 'Your phone keeps working offline. You choose when its people and memories are synced.'}
        </Body>
      </View>

      <GroupedCard contentStyle={styles.cardContent}>
        <SegmentedControl
          accessibilityLabel="Account mode"
          options={[
            { value: 'login', label: 'Sign in' },
            { value: 'register', label: 'Create account' },
          ]}
          value={mode}
          onChange={next => {
            setMode(next);
            setError('');
          }}
        />

        {mode === 'register' && (
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: theme.text }]}>Your name</Text>
            <Field
              accessibilityLabel="Your name"
              autoComplete="name"
              autoCapitalize="words"
              value={displayName}
              onChangeText={setDisplayName}
              maxLength={80}
            />
          </View>
        )}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.text }]}>
            Email address
          </Text>
          <Field
            accessibilityLabel="Email address"
            autoComplete="email"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            maxLength={254}
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.text }]}>Password</Text>
          <Field
            accessibilityLabel="Password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            maxLength={72}
          />
          {mode === 'register' && <Body>Use at least 12 characters.</Body>}
        </View>

        {mode === 'register' && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: cloudConsent }}
            onPress={() => setCloudConsent(value => !value)}
            style={styles.consent}
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: cloudConsent ? theme.accent : theme.controlBorder,
                  backgroundColor: cloudConsent ? theme.accent : theme.surfaceSecondary,
                },
              ]}
            >
              {cloudConsent && (
                <Text style={{ color: theme.onAccent, fontWeight: '800' }}>✓</Text>
              )}
            </View>
            <Text style={[styles.consentText, { color: theme.muted }]}>
              I understand that details I choose to sync are stored in my account’s
              cloud database.
            </Text>
          </Pressable>
        )}

        {error ? <Notice>{error}</Notice> : null}
        <Button
          label={
            busy
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign in securely'
                : 'Create my account'
          }
          icon="arrow-forward"
          disabled={busy || !email.trim() || !password}
          onPress={() => void submit()}
        />
        <Button
          label="Continue offline"
          icon="phone-portrait-outline"
          variant="secondary"
          disabled={busy}
          onPress={onOffline}
        />
      </GroupedCard>
      <Body>
        Your saved details stay on this phone unless you choose to sync them.
      </Body>
    </View>
  );
}

export function ProfileScreen({
  user,
  metadata,
  status,
  message,
  busy,
  hasLocalPhotos,
  photosConsented,
  onConnect,
  onEnablePhotoSync,
  onSync,
  onSignOut,
}: {
  user?: CloudUser;
  metadata: SyncMetadata;
  status: SyncStatus;
  message: string;
  busy: boolean;
  hasLocalPhotos: boolean;
  photosConsented: boolean;
  onConnect: () => void;
  onEnablePhotoSync: () => void;
  onSync: () => void;
  onSignOut: () => void;
}) {
  const theme = useTheme();
  const statusText: Record<SyncStatus, string> = {
    offline: 'Saved on this device. Connect to the internet to sync.',
    'needs-consent': 'Choose whether to sync this phone’s people and memories.',
    syncing: 'Syncing people and memories…',
    synced: metadata.lastSyncedAt
      ? `Last synced ${new Date(metadata.lastSyncedAt).toLocaleString()}`
      : 'Everything is up to date.',
    error: message || 'Sync could not finish. Your on-device records are safe.',
    'wrong-account':
      'This phone’s records are linked to another account. Sign in to that account to sync them.',
  };

  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <Text style={[styles.eyebrow, { color: theme.accent }]}>YOUR ACCOUNT</Text>
        <Title>Profile</Title>
        <Body>
          Account details and the sync status for your people and memories.
        </Body>
      </View>

      <View
        style={[
          styles.cardShadow,
          {
            backgroundColor: theme.surface,
            ...getTactileShadow(
              theme.shadowColor,
              theme.dark ? 0.24 : 0.08,
              theme.dark ? 2 : 3,
            ),
          },
        ]}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.cardBorder },
          ]}
        >
          <TactileTopBevel color={theme.specular} borderRadius={16} />
          <View style={[styles.avatar, { backgroundColor: theme.peach }]}>
            <Text style={[styles.avatarText, { color: theme.peachText }]}>
              {user?.displayName.trim().charAt(0).toUpperCase() || 'Y'}
            </Text>
          </View>
          <Section>{user?.displayName || 'Device-only profile'}</Section>
          <Body>{user?.email || 'No account is connected on this device.'}</Body>
          {user && (
            <>
              <View style={[styles.statusBox, { backgroundColor: theme.peach }]}>
                <Text style={[styles.statusText, { color: theme.peachText }]}>
                  {statusText[status]}
                </Text>
              </View>
              {message && status !== 'error' && <Notice>{message}</Notice>}
              {status === 'wrong-account' ? (
                <Body>
                  To protect private details, records won’t be uploaded to a
                  different account.
                </Body>
              ) : (
                <Button
                  label={
                    busy
                      ? 'Syncing…'
                      : status === 'needs-consent'
                        ? 'Choose sync settings'
                        : 'Sync now'
                  }
                  icon="sync-outline"
                  disabled={busy || status === 'syncing'}
                  onPress={onSync}
                />
              )}
              {hasLocalPhotos && !photosConsented && status !== 'wrong-account' && (
                <>
                  <Body>
                    Photos stay on this phone unless you separately enable private
                    photo sync.
                  </Body>
                  <Button
                    label="Choose photo sync"
                    icon="image-outline"
                    variant="secondary"
                    disabled={busy}
                    onPress={onEnablePhotoSync}
                  />
                </>
              )}
              {photosConsented && (
                <Body>
                  Photo sync is enabled. Photos are stored privately and are only
                  shared with your signed-in account.
                </Body>
              )}
              <Button
                label="Sign out on this device"
                icon="log-out-outline"
                variant="secondary"
                disabled={busy}
                onPress={onSignOut}
              />
            </>
          )}
          {!user && (
            <Button
              label="Sign in or create account"
              icon="log-in-outline"
              onPress={onConnect}
            />
          )}
        </View>
      </View>

      {message && !user ? <Notice>{message}</Notice> : null}
      <Body>
        Items, reminders, and recordings stay on this phone. Photos stay local
        unless you enable photo sync.
      </Body>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 18 },
  intro: { gap: 8 },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  cardShadow: { borderRadius: 16 },
  card: {
    position: 'relative',
    overflow: 'hidden',
    gap: 15,
    padding: 18,
    borderWidth: 1,
    borderRadius: 16,
  },
  cardContent: {
    gap: 15,
    padding: 18,
  },
  fieldGroup: { gap: 7 },
  label: { fontSize: 15, fontWeight: '700', letterSpacing: -0.3 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentText: { flex: 1, fontSize: 15, lineHeight: 22 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 27, fontWeight: '800' },
  statusBox: { borderRadius: 12, padding: 13 },
  statusText: { fontSize: 15, fontWeight: '600', lineHeight: 22 },
});
