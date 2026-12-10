import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Entry, Kind } from '../../memory';
import { Body, Button, GlassBackdrop, Icon, Section, Title, type IconName } from '../ui/controls';
import { EntryList } from '../ui/entries';
import { useTheme } from '../ui/theme';

export function Today({ entries, onOpen, onWrite, onSpeak }: {
  entries: Entry[]; onOpen: (entry: Entry) => void; onWrite: (kind: Kind) => void; onSpeak: () => void;
}) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const stack = width < 380 || fontScale > 1.25;
  const stackCapture = width < 430 || stack;
  const today = Date.now();
  const reminders = entries.filter(entry => entry.kind === 'Reminder' && (entry.due ?? 0) > today)
    .sort((a, b) => (a.due ?? 0) - (b.due ?? 0)).slice(0, 3);

  function shortcut(label: string, icon: IconName, kind: Kind, tone: 'blue' | 'sand') {
    return (
      <Pressable accessibilityRole="button" onPress={() => onWrite(kind)} style={({ pressed }) => [
        styles.shortcut, {
          backgroundColor: theme.glassSurface, borderColor: theme.glassBorder, opacity: pressed ? 0.72 : 1,
        },
      ]}>
        <GlassBackdrop />
        <View style={[styles.shortcutIcon, { backgroundColor: theme[tone] }]}>
          <Icon name={icon} color={tone === 'blue' ? theme.blueText : theme.sandText} />
        </View>
        <Text style={[styles.shortcutLabel, { color: theme.text }]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <>
      <View style={styles.titleBlock}>
        <Text style={[styles.date, { color: theme.accent }]}>
          {new Date(today).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
        </Text>
        <Title>Today</Title>
      </View>

      <View style={[styles.hero, { backgroundColor: theme.glassSurface, borderColor: theme.glassBorder }]}>
        <GlassBackdrop />
        <View style={[styles.halo, { borderColor: theme.accent }]} pointerEvents="none" />
        <View style={[styles.innerHalo, { borderColor: theme.accent }]} pointerEvents="none" />
        <View style={[styles.journal, { backgroundColor: theme.surface }]}>
          <Icon name="book-outline" size={26} color={theme.accent} />
        </View>
        <Text accessibilityRole="header" style={[styles.heroTitle, { color: theme.peachText }]}>
          What would you like to remember?
        </Text>
        <View style={[styles.actions, stackCapture && styles.stack]}>
          <View style={!stackCapture && styles.flex}><Button label="Speak a note" icon="mic-outline" onPress={onSpeak} /></View>
          <View style={!stackCapture && styles.flex}><Button label="Write a note" icon="create-outline" variant="secondary"
            onPress={() => onWrite('Memory')} /></View>
        </View>
      </View>

      <View style={[styles.actions, stack && styles.stack]}>
        {shortcut('Save item', 'cube-outline', 'Item', 'blue')}
        {shortcut('Set reminder', 'notifications-outline', 'Reminder', 'sand')}
      </View>

      {reminders.length > 0 && (
        <View style={styles.section}>
          <Section>Coming up</Section>
          <EntryList entries={reminders} onOpen={onOpen} />
        </View>
      )}
      <View style={styles.section}>
        <Section>Recent entries</Section>
        {entries.length ? <EntryList entries={entries.slice(0, 5)} onOpen={onOpen} /> :
          <View style={[styles.empty, { borderColor: theme.line, backgroundColor: theme.surface }]}>
            <Icon name="leaf-outline" size={21} color={theme.accent} />
            <View style={styles.flex}><Body>Your saved entries will appear here.</Body></View>
          </View>}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  titleBlock: { gap: 4 },
  date: { fontSize: 15, fontWeight: '700' },
  hero: { padding: 20, gap: 16, borderRadius: 29, overflow: 'hidden', borderWidth: 1 },
  halo: { position: 'absolute', right: -44, top: -72, width: 210, height: 210, borderRadius: 105, borderWidth: 1, opacity: 0.17 },
  innerHalo: { position: 'absolute', right: -23, top: -51, width: 168, height: 168, borderRadius: 84, borderWidth: 1, opacity: 0.17 },
  journal: { height: 51, width: 51, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: 29, fontWeight: '700', letterSpacing: -0.65, maxWidth: 420 },
  actions: { flexDirection: 'row', gap: 10 },
  stack: { flexDirection: 'column' },
  shortcut: { position: 'relative', overflow: 'hidden', flexGrow: 1, flexBasis: 0, borderRadius: 19, minHeight: 69, borderWidth: 1,
    padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  shortcutIcon: { height: 35, width: 35, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  shortcutLabel: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  section: { marginTop: 6, gap: 10 },
  empty: { minHeight: 62, padding: 14, borderWidth: 1, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
});
