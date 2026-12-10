import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import type { Entry, Kind } from '../../memory';
import { TactileTopBevel, getTactileShadow } from '../components/ui';
import { Icon, type IconName } from './controls';
import { useTheme } from './theme';

const kindStyles = {
  Memory: { icon: 'book-outline', tone: 'sage', ink: 'sageText' },
  Person: { icon: 'person-outline', tone: 'lilac', ink: 'lilacText' },
  Item: { icon: 'cube-outline', tone: 'blue', ink: 'blueText' },
  Reminder: { icon: 'notifications-outline', tone: 'sand', ink: 'sandText' },
} satisfies Record<
  Kind,
  {
    icon: IconName;
    tone: 'sage' | 'lilac' | 'blue' | 'sand';
    ink: 'sageText' | 'lilacText' | 'blueText' | 'sandText';
  }
>;

export function photoUri(photo: string) {
  return new File(Paths.document, photo).uri;
}

export function entryDate(entry: Entry) {
  return entry.kind === 'Reminder' && entry.due
    ? new Date(entry.due).toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : new Date(entry.createdAt).toLocaleDateString([], { dateStyle: 'medium' });
}

export function EntryList({
  entries,
  onOpen,
  disabled,
}: {
  entries: Entry[];
  onOpen: (entry: Entry) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  if (!entries.length) return null;

  return (
    <View
      style={[
        styles.groupShadow,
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
          styles.group,
          {
            backgroundColor: theme.surface,
            borderColor: theme.cardBorder,
          },
        ]}
      >
        <TactileTopBevel color={theme.specular} borderRadius={16} />
        {entries.map((entry, index) => {
          const { icon, tone, ink } = kindStyles[entry.kind];
          return (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              disabled={disabled}
              onPress={() => onOpen(entry)}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.pressOverlay },
              ]}
            >
              {index > 0 && (
                <View
                  style={[
                    styles.divider,
                    { backgroundColor: theme.line },
                  ]}
                />
              )}
              {entry.photo ? (
                <Image
                  source={{ uri: photoUri(entry.photo) }}
                  style={styles.thumbnail}
                />
              ) : (
                <View
                  style={[
                    styles.thumbnail,
                    { backgroundColor: theme[tone] },
                  ]}
                >
                  <Icon name={icon} color={theme[ink]} />
                </View>
              )}
              <View style={styles.copy}>
                <Text style={[styles.name, { color: theme.text }]}>
                  {entry.title}
                </Text>
                {entry.detail && entry.detail !== entry.title ? (
                  <Text
                    style={[styles.detail, { color: theme.muted }]}
                    numberOfLines={2}
                  >
                    {entry.detail}
                  </Text>
                ) : null}
                <Text style={[styles.meta, { color: theme.muted }]}>
                  {entry.kind} · {entryDate(entry)}
                </Text>
              </View>
              <Icon name="chevron-forward" size={17} color={theme.muted} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  groupShadow: { borderRadius: 16 },
  group: {
    position: 'relative',
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: {
    position: 'relative',
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    gap: 12,
  },
  divider: {
    position: 'absolute',
    top: 0,
    left: 70,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  thumbnail: {
    width: 45,
    height: 45,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 3 },
  name: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3 },
  detail: { fontSize: 15, lineHeight: 20 },
  meta: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.1,
  },
});
