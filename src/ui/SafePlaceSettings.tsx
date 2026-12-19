import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { GroupedCard } from '../components/ui';
import type { PlacesController } from '../features/places';
import type { SafePlaceController } from '../features/safePlace';
import { Body, Button, Choices, Field, Icon, Notice, Section } from './controls';
import { LocationPicker } from './LocationPicker';
import { useTheme } from './theme';

type Draft = {
  name: string;
  address: string;
  latitude?: number;
  longitude?: number;
};

export function SafePlaceSettingsCard({
  safePlace,
  places,
}: {
  safePlace: SafePlaceController;
  places: PlacesController;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState<Draft>();
  const [notice, setNotice] = useState('');
  const saved = safePlace.safePlace;

  function edit(values: Partial<Draft>) {
    setDraft(current => current && { ...current, ...values });
  }

  function startEdit() {
    setNotice('');
    setDraft(saved
      ? {
          name: saved.name,
          address: saved.address,
          latitude: saved.latitude,
          longitude: saved.longitude,
        }
      : { name: 'Home', address: '' });
  }

  async function save() {
    if (!draft) return;
    setNotice('');
    if (!draft.name.trim()) {
      setNotice('Give this place a name, like Home.');
      return;
    }
    if (draft.latitude === undefined || draft.longitude === undefined) {
      setNotice('Pick the address from search or use your current location.');
      return;
    }
    if (await safePlace.save({
      name: draft.name.trim(),
      address: draft.address.trim(),
      latitude: draft.latitude,
      longitude: draft.longitude,
      updatedAt: Date.now(),
    })) {
      setDraft(undefined);
    }
  }

  return (
    <GroupedCard
      header="Safe place"
      footer="Guide Me Home can point back here and Wander Guard can watch it. Location stays on this phone."
      contentStyle={styles.container}
    >
      {safePlace.error ? <Notice>{safePlace.error}</Notice> : null}

      {saved && !draft ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit safe place ${saved.name}`}
          onPress={startEdit}
          style={[styles.row, { backgroundColor: theme.background, borderColor: theme.border }]}
        >
          <View style={[styles.iconWrap, { backgroundColor: theme.sage }]}>
            <Icon name="home-outline" size={20} color={theme.sageText} />
          </View>
          <View style={styles.copy}>
            <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
              {saved.name}
            </Text>
            <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={2}>
              {saved.address || `${saved.latitude.toFixed(5)}, ${saved.longitude.toFixed(5)}`}
            </Text>
          </View>
          <Icon name="chevron-forward" size={16} color={theme.muted} />
        </Pressable>
      ) : !draft ? (
        <>
          <Body>Save the place you call home so help can find you and so leaving it can be noticed.</Body>
          <Button label="Set safe place" icon="home-outline" onPress={startEdit} />
        </>
      ) : null}

      {draft ? (
        <>
          <Section>{saved ? 'Edit safe place' : 'New safe place'}</Section>
          <Field
            accessibilityLabel="Safe place name"
            placeholder="Name (for example, Home)"
            value={draft.name}
            onChangeText={name => edit({ name })}
            maxLength={80}
            editable={!safePlace.busy}
          />

          <Section>Address</Section>
          <LocationPicker
            selected={{ latitude: draft.latitude, longitude: draft.longitude }}
            onUseCurrentLocation={places.currentCoordinates}
            onSelect={location => edit({
              latitude: location.latitude,
              longitude: location.longitude,
              address: location.address || location.name || '',
            })}
            disabled={safePlace.busy}
          />
          {draft.address ? <Body>{draft.address}</Body> : null}

          {notice ? <Notice>{notice}</Notice> : null}
          <Choices>
            <Button
              label={safePlace.busy ? 'Saving…' : 'Save safe place'}
              icon="checkmark"
              disabled={safePlace.busy}
              onPress={() => void save()}
            />
            <Button
              label="Cancel"
              variant="secondary"
              disabled={safePlace.busy}
              onPress={() => setDraft(undefined)}
            />
            {saved ? (
              <Button
                label="Remove"
                variant="danger"
                disabled={safePlace.busy}
                onPress={() => Alert.alert('Remove your safe place?', undefined, [
                  { text: 'Keep', style: 'cancel' },
                  {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: () => {
                      void safePlace.remove().then(removed => {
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
