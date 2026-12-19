import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Entry, Kind } from '../../memory';
import {
  GroupedCard,
  SettingsRow,
  TactileOverheadLayers,
  TactileTopBevel,
  getTactileShadow,
} from '../components/ui';
import { Body, Button, Icon, IconButton, Section, Title } from '../ui/controls';
import { EntryList } from '../ui/entries';
import { useTheme } from '../ui/theme';

function dueLabel(due: number) {
  const diff = due - Date.now();
  if (diff <= 0) return 'now';
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} hr`;
  return new Date(due).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function Today({
  entries,
  onOpen,
  onWrite,
  onSpeak,
  onPlaces,
  onGuideHome,
}: {
  entries: Entry[];
  onOpen: (entry: Entry) => void;
  onWrite: (kind: Kind) => void;
  onSpeak: () => void;
  onPlaces: () => void;
  onGuideHome: () => void;
}) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const stackCapture = width < 400 || fontScale > 1.25;
  const today = Date.now();
  const reminders = entries
    .filter(entry => entry.kind === 'Reminder' && (entry.due ?? 0) > today)
    .sort((a, b) => (a.due ?? 0) - (b.due ?? 0))
    .slice(0, 3);
  const nextReminder = reminders[0];
  const recentMemory = entries.find(entry => entry.kind === 'Memory');

  return (
    <>
      <View style={styles.titleBlock}>
        <Text style={[styles.date, { color: theme.accent }]}>
          {new Date(today).toLocaleDateString([], {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </Text>
        <Title>Today</Title>
      </View>

      <View
        style={[
          styles.heroShadow,
          {
            backgroundColor: theme.surface,
            ...getTactileShadow(
              theme.shadowColor,
              theme.dark ? 0.28 : 0.1,
              theme.dark ? 2 : 3,
            ),
          },
        ]}
      >
        <View
          style={[
            styles.hero,
            {
              backgroundColor: theme.surface,
              borderColor: theme.cardBorder,
            },
          ]}
        >
          <TactileTopBevel color={theme.specular} borderRadius={20} />

          <View style={styles.heroHeader}>
            <View
              style={[
                styles.journal,
                {
                  backgroundColor: theme.primaryOrange,
                  borderColor: theme.controlBorder,
                },
              ]}
            >
              <TactileOverheadLayers intensity="accent" />
              <TactileTopBevel color={theme.bevelAccent} borderRadius={12} />
              <Icon name="book-outline" size={22} color={theme.onAccent} />
            </View>
            <View style={styles.heroCopy}>
              <Text
                accessibilityRole="header"
                style={[styles.heroTitle, { color: theme.text }]}
              >
                What would you like to remember?
              </Text>
              <Text style={[styles.heroSubtitle, { color: theme.muted }]}>
                Capture a quick voice note or write it down.
              </Text>
            </View>
          </View>

          <View style={[styles.actions, stackCapture && styles.stack]}>
            <View style={!stackCapture && styles.flex}>
              <Button label="Speak a note" icon="mic-outline" onPress={onSpeak} />
            </View>
            <View style={!stackCapture && styles.flex}>
              <Button
                label="Write a note"
                icon="create-outline"
                variant="secondary"
                onPress={() => onWrite('Memory')}
              />
            </View>
          </View>
        </View>
      </View>

      <GroupedCard
        header="At a glance"
        footer="Quick actions and what is coming up."
        contentStyle={styles.widget}
      >
          <SettingsRow
            leading={
              <View style={[styles.rowIcon, { backgroundColor: theme.sand }]}>
                <Icon name="notifications-outline" size={19} color={theme.sandText} />
              </View>
            }
            title={nextReminder ? nextReminder.title : 'No reminder scheduled'}
            subtitle={nextReminder ? `Next reminder · ${dueLabel(nextReminder.due ?? 0)}` : 'Tap to plan one'}
            onPress={nextReminder ? () => onOpen(nextReminder) : () => onWrite('Reminder')}
          />
          {recentMemory ? (
            <SettingsRow
              showDivider
              leading={
                <View style={[styles.rowIcon, { backgroundColor: theme.blue }]}>
                  <Icon name="sparkles-outline" size={19} color={theme.blueText} />
                </View>
              }
              title={recentMemory.title}
              subtitle="Revisit a memory"
              onPress={() => onOpen(recentMemory)}
            />
          ) : null}
          <View style={styles.widgetActions}>
            <IconButton label="Speak a note" icon="mic-outline" onPress={onSpeak} />
            <IconButton label="Write a note" icon="create-outline" onPress={() => onWrite('Memory')} />
            <IconButton label="Set a reminder" icon="notifications-outline" onPress={() => onWrite('Reminder')} />
          </View>
      </GroupedCard>

      <GroupedCard header="Quick Actions">
        <SettingsRow
          leading={
            <View style={[styles.rowIcon, { backgroundColor: theme.blue }]}>
              <Icon name="cube-outline" size={19} color={theme.blueText} />
            </View>
          }
          title="Save item"
          subtitle="Keep track of where things are"
          onPress={() => onWrite('Item')}
        />
        <SettingsRow
          showDivider
          leading={
            <View style={[styles.rowIcon, { backgroundColor: theme.sand }]}>
              <Icon
                name="notifications-outline"
                size={19}
                color={theme.sandText}
              />
            </View>
          }
          title="Set reminder"
          subtitle="Schedule a timely alert"
          onPress={() => onWrite('Reminder')}
        />
        <SettingsRow
          showDivider
          leading={
            <View style={[styles.rowIcon, { backgroundColor: theme.sage }]}>
              <Icon
                name="location-outline"
                size={19}
                color={theme.sageText}
              />
            </View>
          }
          title="Places"
          subtitle="Recall memories where you go"
          onPress={onPlaces}
        />
        <SettingsRow
          showDivider
          leading={
            <View style={[styles.rowIcon, { backgroundColor: theme.peach }]}>
              <Icon
                name="compass-outline"
                size={19}
                color={theme.peachText}
              />
            </View>
          }
          title="Guide me home"
          subtitle="Walk back to your safe place"
          onPress={onGuideHome}
        />
      </GroupedCard>

      {reminders.length > 0 && (
        <View style={styles.section}>
          <Section>Coming up</Section>
          <EntryList entries={reminders} onOpen={onOpen} />
        </View>
      )}
      <View style={styles.section}>
        <Section>Recent entries</Section>
        {entries.length ? (
          <EntryList entries={entries.slice(0, 5)} onOpen={onOpen} />
        ) : (
          <GroupedCard contentStyle={styles.empty}>
            <Icon name="leaf-outline" size={21} color={theme.accent} />
            <View style={styles.flex}>
              <Body>Your saved entries will appear here.</Body>
            </View>
          </GroupedCard>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  titleBlock: { gap: 2 },
  date: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  heroShadow: { borderRadius: 20 },
  hero: {
    position: 'relative',
    padding: 18,
    gap: 16,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  journal: {
    position: 'relative',
    overflow: 'hidden',
    height: 44,
    width: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    flex: 1,
    gap: 3,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  actions: { flexDirection: 'row', gap: 10 },
  stack: { flexDirection: 'column' },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: 4, gap: 10 },
  widget: { paddingVertical: 4 },
  widgetActions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
  },
  empty: {
    minHeight: 62,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flex: { flex: 1 },
});
