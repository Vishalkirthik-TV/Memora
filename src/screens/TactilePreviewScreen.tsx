import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  GroupedCard,
  SearchField,
  SegmentedControl,
  SettingsRow,
  TactileButton,
  TactileInput,
  TactileSlider,
} from '../components/ui';
import { useTheme, type ThemeMode } from '../ui/theme';

function BadgeDot({ color }: { color: string }) {
  return <View style={[styles.badgeDot, { backgroundColor: color }]} />;
}

export function TactilePreviewScreen() {
  const theme = useTheme();
  const [segment, setSegment] = useState<'today' | 'week' | 'month'>('today');
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [noteTitle, setNoteTitle] = useState('Morning walk in the garden');
  const [showError, setShowError] = useState(false);
  const [volume, setVolume] = useState(72);
  const [speed, setSpeed] = useState(1.0);
  const [rowStatus, setRowStatus] = useState('Tap any row or button to test');

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: theme.accent }]}>
          APPLE HIG · PURE REACT NATIVE
        </Text>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          Tactile UI Preview
        </Text>
        <Text style={[styles.subtitle, { color: theme.muted }]}>
          Zero external UI dependencies. Switch between Light and Dark mode below
          to inspect surfaces, bevels, borders, and spring physics.
        </Text>
      </View>

      <GroupedCard
        header="Theme Mode"
        footer={`Active surface: ${theme.dark ? 'Dark (#000000 / #1C1C1E)' : 'Light (#F2F2F7 / #FFFFFF)'} · Orange: ${theme.primaryOrange}`}
      >
        <View style={styles.cardPad}>
          <SegmentedControl<ThemeMode>
            accessibilityLabel="Preview appearance mode"
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={theme.mode}
            onChange={next => {
              void theme.setMode(next);
            }}
          />
        </View>
      </GroupedCard>

      <GroupedCard header="Tactile Buttons">
        <View style={styles.cardPad}>
          <TactileButton
            label="Primary Orange Action"
            variant="primary"
            size="lg"
            loading={loadingDemo}
            onPress={() => {
              setLoadingDemo(true);
              setTimeout(() => setLoadingDemo(false), 900);
            }}
          />
          <TactileButton
            label="Secondary Tactile Surface"
            variant="secondary"
            size="md"
            onPress={() => setRowStatus('Secondary button pressed')}
          />
          <View style={styles.rowWrap}>
            <TactileButton
              label="Small"
              variant="primary"
              size="sm"
              onPress={() => setRowStatus('Small primary pressed')}
            />
            <TactileButton
              label="Ghost"
              variant="ghost"
              size="sm"
              onPress={() => setRowStatus('Ghost button pressed')}
            />
            <TactileButton
              label="Destructive"
              variant="destructive"
              size="sm"
              onPress={() => setRowStatus('Destructive button pressed')}
            />
            <TactileButton
              label="Disabled"
              variant="secondary"
              size="sm"
              disabled
              onPress={() => {}}
            />
          </View>
        </View>
      </GroupedCard>

      <GroupedCard
        header="Segmented Control"
        footer={`Selected range: ${segment.toUpperCase()}`}
      >
        <View style={styles.cardPad}>
          <SegmentedControl
            accessibilityLabel="Time range"
            options={[
              { value: 'today', label: 'Today' },
              { value: 'week', label: '7 Days' },
              { value: 'month', label: '30 Days' },
            ]}
            value={segment}
            onChange={setSegment}
          />
        </View>
      </GroupedCard>

      <GroupedCard
        header="Control Center Sliders"
        footer="Built with pure React Native PanResponder — tap or drag smoothly."
      >
        <View style={styles.cardPad}>
          <TactileSlider
            label="Reminder Volume"
            value={volume}
            minimumValue={0}
            maximumValue={100}
            step={1}
            formatValue={v => `${Math.round(v)}%`}
            onValueChange={setVolume}
          />
          <TactileSlider
            label="Speech Speed"
            value={speed}
            minimumValue={0.5}
            maximumValue={2.0}
            step={0.1}
            formatValue={v => `${v.toFixed(1)}×`}
            onValueChange={setSpeed}
          />
        </View>
      </GroupedCard>

      <GroupedCard header="Inputs & Search">
        <View style={styles.cardPad}>
          <SearchField
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search memories, people, items"
          />
          <TactileInput
            label="Memory Title"
            value={noteTitle}
            onChangeText={setNoteTitle}
            placeholder="Enter a title"
            helperText="Tap inside to preview the tactile orange focus ring."
            error={showError ? 'Title cannot be empty when error state is active.' : undefined}
          />
          <TactileButton
            label={showError ? 'Clear Input Error State' : 'Preview Input Error State'}
            variant="ghost"
            size="sm"
            onPress={() => setShowError(v => !v)}
          />
        </View>
      </GroupedCard>

      <GroupedCard header="Settings Rows" footer={rowStatus}>
        <SettingsRow
          leading={<BadgeDot color={theme.primaryOrange} />}
          title="Reminder Chime"
          subtitle="Play gentle tone before reading aloud"
          switchValue={chimeEnabled}
          onSwitchChange={setChimeEnabled}
        />
        <SettingsRow
          showDivider
          leading={<BadgeDot color={theme.blueText} />}
          title="Auto-Save Voice Notes"
          switchValue={autoSaveEnabled}
          onSwitchChange={setAutoSaveEnabled}
        />
        <SettingsRow
          showDivider
          leading={<BadgeDot color={theme.sageText} />}
          title="Saved Entries"
          value="128"
          onPress={() => setRowStatus('Opened Saved Entries row')}
        />
        <SettingsRow
          showDivider
          title="Reset Preview State"
          destructive
          showChevron={false}
          onPress={() => {
            setVolume(72);
            setSpeed(1.0);
            setSearchQuery('');
            setNoteTitle('Morning walk in the garden');
            setShowError(false);
            setSegment('today');
            setRowStatus('Preview state reset');
          }}
        />
      </GroupedCard>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: 20,
    paddingBottom: 16,
  },
  header: {
    gap: 6,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 21,
  },
  cardPad: {
    padding: 16,
    gap: 12,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeDot: {
    width: 28,
    height: 28,
    borderRadius: 8,
  },
});
