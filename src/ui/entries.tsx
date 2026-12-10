import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import type { Entry, Kind } from '../../memory';
import { GlassBackdrop, Icon, type IconName } from './controls';
import { useTheme } from './theme';

const kindStyles = {
  Memory: { icon: 'book-outline', tone: 'sage', ink: 'sageText' },
  Person: { icon: 'person-outline', tone: 'lilac', ink: 'lilacText' },
  Item: { icon: 'cube-outline', tone: 'blue', ink: 'blueText' },
  Reminder: { icon: 'notifications-outline', tone: 'sand', ink: 'sandText' },
} satisfies Record<Kind, { icon: IconName; tone: 'sage' | 'lilac' | 'blue' | 'sand'; ink: 'sageText' | 'lilacText' | 'blueText' | 'sandText' }>;

export function photoUri(photo: string) {
  return new File(Paths.document, photo).uri;
}

export function entryDate(entry: Entry) {
  return entry.kind === 'Reminder' && entry.due
    ? new Date(entry.due).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
    : new Date(entry.createdAt).toLocaleDateString([], { dateStyle: 'medium' });
}

export function EntryList({ entries, onOpen, disabled }: {
  entries: Entry[]; onOpen: (entry: Entry) => void; disabled?: boolean;
}) {
  const theme = useTheme();
  if (!entries.length) return null;
  return (
    <View style={[styles.group, { backgroundColor: theme.glassSurface, borderColor: theme.glassBorder }]}>
      <GlassBackdrop />
      {entries.map((entry, index) => {
        const { icon, tone, ink } = kindStyles[entry.kind];
        return (
          <Pressable key={entry.id} accessibilityRole="button" disabled={disabled}
            onPress={() => onOpen(entry)} style={({ pressed }) => [
              styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.line },
              pressed && { backgroundColor: theme.background },
            ]}>
            {entry.photo ? <Image source={{ uri: photoUri(entry.photo) }} style={styles.thumbnail} /> :
              <View style={[styles.thumbnail, { backgroundColor: theme[tone] }]}>
                <Icon name={icon} color={theme[ink]} />
              </View>}
            <View style={styles.copy}>
              <Text style={[styles.name, { color: theme.text }]}>{entry.title}</Text>
              {entry.detail && entry.detail !== entry.title ? (
                <Text style={[styles.detail, { color: theme.muted }]} numberOfLines={2}>{entry.detail}</Text>
              ) : null}
              <Text style={[styles.meta, { color: theme.muted }]}>{entry.kind} · {entryDate(entry)}</Text>
            </View>
            <Icon name="chevron-forward" size={17} color={theme.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderWidth: 1, borderRadius: 21, overflow: 'hidden' },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', padding: 13, gap: 12 },
  thumbnail: { width: 45, height: 45, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 3 },
  name: { fontSize: 18, fontWeight: '700' },
  detail: { fontSize: 16 },
  meta: { fontSize: 13 },
});
