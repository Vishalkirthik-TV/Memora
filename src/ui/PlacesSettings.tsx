import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Entry } from '../../memory';
import { GroupedCard, SegmentedControl, TactileSlider } from '../components/ui';
import { newPlaceId, type Place, type PlacesController } from '../features/places';
import { Body, Button, Choices, Field, Icon, Notice, Section } from './controls';
import { LocationPicker } from './LocationPicker';
import { useTheme } from './theme';

type Draft = Omit<Place, 'latitude' | 'longitude'> & { latitude?: number; longitude?: number };

function newDraft(): Draft {
  return { id: newPlaceId(), name: '', radius: 150, enabled: true };
}

export function PlacesSettingsCard({
  places,
  entries,
}: {
  places: PlacesController;
  entries: Entry[];
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState<Draft>();
  const [formError, setFormError] = useState('');

  const existing = draft ? places.places.some(place => place.id === draft.id) : false;

  function edit(values: Partial<Draft>) {
    setDraft(current => current && { ...current, ...values });
  }

  function startNew() {
    setFormError('');
    setDraft(newDraft());
  }

  function startEdit(place: Place) {
    setFormError('');
    setDraft(place);
  }

  async function save() {
    if (!draft) return;
    setFormError('');
    if (!draft.name.trim()) {
      setFormError('Give this place a name.');
      return;
    }
    if (draft.latitude === undefined || draft.longitude === undefined) {
      setFormError('Pick a location from search or use your current location.');
      return;
    }
    if (!draft.entryId) {
      setFormError('Choose a memory to recall here.');
      return;
    }
    if (await places.save({
      ...draft,
      name: draft.name.trim(),
      latitude: draft.latitude,
      longitude: draft.longitude,
    })) {
      setDraft(undefined);
    }
  }

  return (
    <GroupedCard
      header="Saved places"
      footer="Recall a memory when you arrive at a place you visit outdoors, like a shop, clinic, or family home. Room-level use inside a building is not supported. Location stays on this phone. Search results © OpenStreetMap contributors."
      contentStyle={styles.container}
    >
      {!places.backgroundGranted ? (
        <>
          <Notice>
            Background location lets NeoMemory notice arrivals while the app is closed. It is used
            only for place recall on this phone.
          </Notice>
          <Button
            label="Allow location access"
            icon="navigate-outline"
            onPress={() => void places.requestPermissions()}
          />
        </>
      ) : null}

      {places.error ? <Notice>{places.error}</Notice> : null}

      {places.places.length ? places.places.map(place => {
        const entry = place.entryId ? entries.find(item => item.id === place.entryId) : undefined;
        return (
          <Pressable
            key={place.id}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${place.name}`}
            onPress={() => startEdit(place)}
            style={[styles.row, { backgroundColor: theme.background, borderColor: theme.border }]}
          >
            <View style={[styles.iconWrap, { backgroundColor: place.enabled ? theme.sage : theme.recessed }]}>
              <Icon
                name="location-outline"
                size={20}
                color={place.enabled ? theme.sageText : theme.muted}
              />
            </View>
            <View style={styles.copy}>
              <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                {place.name}
              </Text>
              <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={1}>
                {place.enabled
                  ? `${place.radius} m · ${entry?.title ?? 'No memory linked'}`
                  : 'Paused'}
              </Text>
            </View>
            <Icon name="chevron-forward" size={16} color={theme.muted} />
          </Pressable>
        );
      }) : <Body>No places yet. Add one you visit often.</Body>}

      {!draft ? <Button label="Add a place" icon="add" onPress={startNew} /> : null}

      {draft ? (
        <>
          <Section>{existing ? 'Edit place' : 'New place'}</Section>
          <Field
            accessibilityLabel="Place name"
            placeholder="Place name (for example, Pharmacy)"
            value={draft.name}
            onChangeText={name => edit({ name })}
            maxLength={100}
            editable={!places.busy}
          />

          <Section>Find on OpenStreetMap</Section>
          <LocationPicker
            selected={{ latitude: draft.latitude, longitude: draft.longitude }}
            onUseCurrentLocation={places.currentCoordinates}
            onSelect={location => edit({
              latitude: location.latitude,
              longitude: location.longitude,
              name: draft.name.trim() ? draft.name : location.name ?? draft.name,
            })}
            disabled={places.busy}
          />

          <Section>Recall radius</Section>
          <TactileSlider
            label="Radius"
            accessibilityLabel="Recall radius in meters"
            minimumValue={50}
            maximumValue={500}
            step={25}
            value={draft.radius}
            onValueChange={radius => edit({ radius })}
            formatValue={value => `${Math.round(value)} m`}
          />
          <Body>A larger radius notices you sooner. 100–200 m works well for a building or street.</Body>

          <Section>Memory to recall</Section>
          {entries.length ? entries.slice(0, 12).map(entry => {
            const selected = entry.id === draft.entryId;
            return (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => edit({ entryId: selected ? undefined : entry.id })}
                style={[styles.row, {
                  backgroundColor: selected ? theme.peach : theme.background,
                  borderColor: selected ? theme.accent : theme.border,
                }]}
              >
                <View style={styles.copy}>
                  <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                    {entry.title}
                  </Text>
                  <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={1}>
                    {entry.kind}
                  </Text>
                </View>
                <Icon
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={selected ? theme.accent : theme.muted}
                />
              </Pressable>
            );
          }) : <Body>Save a memory first, then link it to a place.</Body>}

          <Section>Recall at this place</Section>
          <SegmentedControl<'on' | 'off'>
            accessibilityLabel="Recall at this place"
            options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
            value={draft.enabled ? 'on' : 'off'}
            onChange={value => edit({ enabled: value === 'on' })}
          />

          {formError ? <Notice>{formError}</Notice> : null}
          <Choices>
            <Button
              label={places.busy ? 'Saving…' : 'Save place'}
              icon="checkmark"
              disabled={places.busy}
              onPress={() => void save()}
            />
            <Button
              label="Cancel"
              variant="secondary"
              disabled={places.busy}
              onPress={() => setDraft(undefined)}
            />
            {existing ? (
              <Button
                label="Remove place"
                variant="danger"
                disabled={places.busy}
                onPress={() => Alert.alert('Remove this place?', undefined, [
                  { text: 'Keep', style: 'cancel' },
                  {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: () => {
                      void places.remove(draft.id).then(removed => {
                        if (removed) setDraft(undefined);
                      });
                    },
                  },
                ])}
              />
            ) : null}
          </Choices>
        </>
      ) : null}
    </GroupedCard>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, padding: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  rowTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  rowSub: { fontSize: 13 },
  copy: { flex: 1, gap: 2 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
