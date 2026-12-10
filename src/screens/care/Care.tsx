import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Speech from 'expo-speech';
import { type Entry } from '../../../memory';
import { type CareActivity, type Routine, type useCare } from '../../features/care';
import { Body, Button, Choice, Choices, GlassBackdrop, Icon, IconButton, Notice, Section, Title, type IconName } from '../../ui/controls';
import { EntryList } from '../../ui/entries';
import { useTheme } from '../../ui/theme';
import { ActivityGame, GuidedActivity } from './Activities';
import { CareHelp, CareLog, CareReport, CareRoutine } from './CareTools';
import { ActivityArt, Reveal, type CareTone } from './CareMotion';
import { GardenPairs } from './GardenPairs';
import { GardenTrail } from './GardenTrail';
import { PicnicPack } from './PicnicPack';
import { FireflyGlade } from './FireflyGlade';
import { MosaicWorkshop } from './MosaicWorkshop';
import { CharmStacks } from './CharmStacks';
import { PhotoRecall } from './PhotoRecall';
import { LanternDetails } from './LanternDetails';

type Page = 'Care' | 'Familiar circle' | 'Daily log' | 'Daily routine' | 'Help card' | 'Care summary' | CareActivity;
type Tile = { page: Page; icon: IconName; detail: string; tone: CareTone };
const games: Tile[] = [
  { page: 'Mosaic workshop', icon: 'extension-puzzle-outline', detail: 'Fit colored tiles into a shape.', tone: 'blue' },
  { page: 'Charm stacks', icon: 'albums-outline', detail: 'Move numbered charms to match a display.', tone: 'sand' },
  { page: 'Photo recall', icon: 'camera-outline', detail: 'Study objects and spot which you’ve seen.', tone: 'lilac' },
  { page: 'Lantern details', icon: 'bulb-outline', detail: 'Find the lantern that looks different.', tone: 'sage' },
  { page: 'Lantern trail', icon: 'trail-sign-outline', detail: 'Follow a trail of glowing garden plots.', tone: 'sage' },
  { page: 'Picnic baskets', icon: 'basket-outline', detail: 'Pack each item in the right basket.', tone: 'sand' },
  { page: 'Firefly glade', icon: 'sparkles-outline', detail: 'Catch a glowing firefly as it drifts by.', tone: 'blue' },
  { page: 'Garden pairs', icon: 'flower-outline', detail: 'Turn over cards to find matching pairs.', tone: 'lilac' },
];
const prompts: Tile[] = [
  { page: 'Look again', icon: 'eye-outline', detail: 'Read a clue, then recall one detail.', tone: 'sage' },
  { page: 'Pick the category', icon: 'shapes-outline', detail: 'Choose an item that belongs.', tone: 'blue' },
  { page: 'Put it in order', icon: 'list-outline', detail: 'Choose what comes next in an everyday task.', tone: 'sand' },
];
const calm: Tile[] = [
  { page: 'Quiet pause', icon: 'moon-outline', detail: 'Take a short, guided break.', tone: 'lilac' },
  { page: 'Gentle movement', icon: 'body-outline', detail: 'Move at your own pace while seated.', tone: 'sage' },
];
const circle: Tile = { page: 'Familiar circle', icon: 'images-outline', detail: 'Revisit your people and stories.', tone: 'sage' };
const tools: Tile[] = [
  { page: 'Daily log', icon: 'journal-outline', detail: 'Keep notes about the day.', tone: 'sage' },
  { page: 'Daily routine', icon: 'calendar-outline', detail: 'Plan tasks and log what’s done.', tone: 'blue' },
  { page: 'Care summary', icon: 'document-text-outline', detail: 'Review and share the past seven days.', tone: 'lilac' },
];
const helpTile: Tile = { page: 'Help card', icon: 'heart-outline', detail: 'Show a trusted contact and helpful details.', tone: 'sand' };
const visualPuzzles = new Set<Page>(['Mosaic workshop', 'Charm stacks', 'Photo recall', 'Lantern details']);

export function Care({ store, entries, onOpenEntry, onReminder, onAddPerson, onAddMemory, scrollToTop }: {
  store: ReturnType<typeof useCare>; entries: Entry[]; onOpenEntry: (entry: Entry) => void;
  onReminder: (routine: Routine) => void; onAddPerson: () => void; onAddMemory: () => void;
  scrollToTop: () => void;
}) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const columns = width >= 370 && fontScale <= 1.2;
  const [page, setPage] = useState<Page>('Care');
  const [caregiver, setCaregiver] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (page === 'Care') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!store.busy) setPage('Care');
      return true;
    });
    return () => back.remove();
  }, [page, store.busy]);

  useEffect(() => () => { void Speech.stop(); }, [page]);
  useEffect(scrollToTop, [page, scrollToTop]);

  function openTile(tile: Tile) {
    setMessage('');
    setPage(tile.page);
  }

  function renderTile(tile: Tile) {
    const ink = { sage: theme.peachText, blue: theme.blueText, sand: theme.sandText, lilac: theme.lilacText };
    const background = { sage: theme.peach, blue: theme.blue, sand: theme.sand, lilac: theme.lilac };
    return (
      <Pressable key={tile.page} accessibilityRole="button" disabled={store.busy} onPress={() => openTile(tile)}
        style={({ pressed }) => [styles.tile, {
        backgroundColor: theme.glassSurface, borderColor: theme.glassBorder, opacity: pressed ? 0.75 : 1,
      }]}>
        <GlassBackdrop />
        <View style={[styles.tileIcon, { backgroundColor: background[tile.tone] }]}>
          <Icon name={tile.icon} color={ink[tile.tone]} />
        </View>
        <View style={styles.tileCopy}>
          <Text style={[styles.tileTitle, { color: theme.text }]}>{tile.page}</Text>
          <Body>{tile.detail}</Body>
        </View>
        <Icon name="chevron-forward" size={16} color={theme.muted} />
      </Pressable>
    );
  }

  function renderActivity(tile: Tile) {
    return (
      <Pressable key={tile.page} accessibilityRole="button" disabled={store.busy}
        onPress={() => openTile(tile)} style={({ pressed }) => [
          styles.activity, columns && styles.column, {
            backgroundColor: theme.glassSurface, borderColor: theme.glassBorder,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}>
        <GlassBackdrop />
        <ActivityArt icon={tile.icon} tone={tile.tone} small />
        <View style={styles.activityLabel}>
          <Text style={[styles.tileTitle, styles.titleFlex, { color: theme.text }]}>{tile.page}</Text>
          <Icon name="chevron-forward" size={15} color={theme.muted} />
        </View>
        <Body>{tile.detail}</Body>
      </Pressable>
    );
  }

  async function complete(name: CareActivity) {
    if (await store.recordActivity(name)) {
      setPage('Care');
      setMessage('Activity saved.');
    }
  }

  if (!store.data) return (
    <>
      <Title>Care</Title>
      {store.error ? <><Notice>{store.error}</Notice><Button label="Try again" onPress={store.load} /></> :
        <Body>Opening Care…</Body>}
    </>
  );

  const readyStore = { ...store, data: store.data };
  const people = entries.filter(entry => entry.kind === 'Person');
  const memories = entries.filter(entry => entry.kind === 'Memory');
  const compactHeader = visualPuzzles.has(page);

  return (
    <>
      {page !== 'Care' && !compactHeader && <Button label="Back to Care" icon="arrow-back" variant="secondary" disabled={store.busy}
        onPress={() => setPage('Care')} />}
      {compactHeader ? <View style={styles.puzzleTitle}>
        <IconButton label="Back to Care" icon="chevron-back" disabled={store.busy} onPress={() => setPage('Care')} />
        <View style={styles.titleFlex}><Section>{page}</Section></View>
      </View> : <Title>{page}</Title>}
      {store.error && <Notice>{store.error}</Notice>}
      {page === 'Care' && (
        <>
          {message && <Notice>{message}</Notice>}
          <Choices>
            <Choice label="For me" active={!caregiver} onPress={() => setCaregiver(false)} />
            <Choice label="Caregiver tools" active={caregiver} onPress={() => setCaregiver(true)} />
          </Choices>
          <Reveal key={caregiver ? 'caregiver' : 'activities'}>
            {caregiver ? (
              <>
                <Section>Daily support</Section>
                {tools.map(renderTile)}
              </>
            ) : (
              <>
                <Pressable accessibilityRole="button" disabled={store.busy} onPress={() => openTile(circle)}
                  style={({ pressed }) => [styles.feature, {
                    backgroundColor: theme.glassSurface, borderColor: theme.glassBorder, opacity: pressed ? 0.78 : 1,
                  }]}>
                  <GlassBackdrop />
                  <View style={styles.tileCopy}>
                    <Text style={[styles.featureTitle, { color: theme.peachText }]}>Familiar circle</Text>
                    <Text style={[styles.featureDetail, { color: theme.peachText }]}>{circle.detail}</Text>
                  </View>
                  <View style={styles.featureArt}><ActivityArt icon={circle.icon} tone={circle.tone} small /></View>
                </Pressable>
                <Section>Games</Section>
                <View style={[styles.grid, columns && styles.columns]}>{games.map(renderActivity)}</View>
                <Section>Quick prompts</Section>
                {prompts.map(renderTile)}
                <Section>Take a quiet moment</Section>
                {calm.map(renderTile)}
              </>
            )}
            {renderTile(helpTile)}
          </Reveal>
        </>
      )}
      {(page === 'Look again' || page === 'Pick the category' || page === 'Put it in order') &&
        <ActivityGame key={page} game={page} busy={store.busy} onComplete={complete} />}
      {page === 'Garden pairs' && <GardenPairs busy={store.busy} onComplete={() => void complete('Garden pairs')} />}
      {page === 'Lantern trail' && <GardenTrail busy={store.busy} onComplete={() => void complete('Lantern trail')} />}
      {page === 'Picnic baskets' && <PicnicPack busy={store.busy} onComplete={() => void complete('Picnic baskets')} />}
      {page === 'Firefly glade' && <FireflyGlade busy={store.busy} onComplete={() => void complete('Firefly glade')} />}
      {page === 'Mosaic workshop' && <MosaicWorkshop busy={store.busy} onComplete={() => void complete('Mosaic workshop')} />}
      {page === 'Charm stacks' && <CharmStacks busy={store.busy} onComplete={() => void complete('Charm stacks')} />}
      {page === 'Photo recall' && <PhotoRecall busy={store.busy} onComplete={() => void complete('Photo recall')} />}
      {page === 'Lantern details' && <LanternDetails busy={store.busy} onComplete={() => void complete('Lantern details')} />}
      {(page === 'Quiet pause' || page === 'Gentle movement') &&
        <GuidedActivity key={page} name={page} busy={store.busy} onComplete={complete} />}
      {page === 'Familiar circle' && (
        <>
          <Section>People</Section>
          {people.length ? <EntryList entries={people} onOpen={onOpenEntry} /> :
            <Body>Add someone you know to see their card here.</Body>}
          <Button label="Add a person" icon="person-add-outline" variant="secondary" onPress={onAddPerson} />
          <Section>Memories</Section>
          {memories.length ? <EntryList entries={memories} onOpen={onOpenEntry} /> :
            <Body>Save a story or a photo to revisit it here.</Body>}
          <Button label="Add a memory" icon="add" variant="secondary" onPress={onAddMemory} />
        </>
      )}
      {page === 'Daily log' && <CareLog store={readyStore} />}
      {page === 'Daily routine' && <CareRoutine store={readyStore} onReminder={onReminder} />}
      {page === 'Help card' && <CareHelp store={readyStore} />}
      {page === 'Care summary' && <CareReport data={store.data} />}
    </>
  );
}

const styles = StyleSheet.create({
  feature: { position: 'relative', overflow: 'hidden', minHeight: 134, padding: 15, gap: 8,
    borderWidth: 1, borderRadius: 25, flexDirection: 'row', alignItems: 'center' },
  featureTitle: { fontSize: 25, fontWeight: '700', letterSpacing: -0.5 },
  featureDetail: { fontSize: 16 },
  featureArt: { width: 97 },
  grid: { gap: 10 },
  columns: { flexDirection: 'row', flexWrap: 'wrap' },
  activity: { position: 'relative', overflow: 'hidden', padding: 9, gap: 7, borderRadius: 21, borderWidth: 1 },
  column: { flexBasis: '47%', flexGrow: 1 },
  activityLabel: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  titleFlex: { flex: 1 },
  puzzleTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tile: { position: 'relative', overflow: 'hidden', minHeight: 76, borderRadius: 21, borderWidth: 1, padding: 13, gap: 12,
    flexDirection: 'row', alignItems: 'center' },
  tileIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileCopy: { flex: 1, gap: 3 },
  tileTitle: { fontSize: 18, fontWeight: '700' },
});
