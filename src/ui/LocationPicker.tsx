import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { searchOpenStreetMap, type OsmPlace } from '../features/places';
import { Body, Button, Field, Icon, IconButton, Notice } from './controls';
import { useTheme } from './theme';

export type PickedLocation = {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
};

/**
 * Shared OpenStreetMap search + current-location picker used by the
 * Places screen and the Safe place setting.
 */
export function LocationPicker({
  selected,
  onSelect,
  onUseCurrentLocation,
  disabled,
}: {
  selected?: { latitude?: number; longitude?: number };
  onSelect: (location: PickedLocation) => void;
  onUseCurrentLocation: () => Promise<{ latitude: number; longitude: number } | undefined>;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OsmPlace[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');

  async function search() {
    const value = query.trim();
    if (!value || searching) return;
    setSearching(true);
    setNotice('');
    setSearched(false);
    setResults([]);
    try {
      setResults(await searchOpenStreetMap(value));
      setSearched(true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'OpenStreetMap search failed.');
    } finally {
      setSearching(false);
    }
  }

  async function useCurrent() {
    setLocating(true);
    setNotice('');
    try {
      const coordinates = await onUseCurrentLocation();
      if (!coordinates) return;
      let address = '';
      try {
        const [place] = await Location.reverseGeocodeAsync(coordinates);
        if (place) {
          address = [place.name, place.street, place.city, place.region].filter(Boolean).join(', ');
        }
      } catch {
        // An address is a nice extra; coordinates are enough.
      }
      onSelect({ ...coordinates, address });
    } finally {
      setLocating(false);
    }
  }

  const pinned = selected?.latitude !== undefined && selected?.longitude !== undefined;

  return (
    <>
      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <Field
            accessibilityLabel="Search OpenStreetMap"
            placeholder="Shop, clinic, or address"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => void search()}
            returnKeyType="search"
            editable={!searching && !disabled}
          />
        </View>
        <IconButton
          label="Search OpenStreetMap"
          icon="search-outline"
          disabled={disabled || searching || !query.trim()}
          onPress={() => void search()}
        />
      </View>
      {searching ? <Body>Searching OpenStreetMap…</Body> : null}
      {results.map(result => (
        <Pressable
          key={result.id}
          accessibilityRole="button"
          accessibilityLabel={`Use ${result.name}`}
          onPress={() => {
            onSelect(result);
            setQuery(result.name);
            setResults([]);
          }}
          style={[styles.row, { backgroundColor: theme.background, borderColor: theme.border }]}
        >
          <View style={styles.copy}>
            <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
              {result.name}
            </Text>
            <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={2}>
              {result.address}
            </Text>
          </View>
          <Icon name="add-circle-outline" size={20} color={theme.accent} />
        </Pressable>
      ))}
      {searched && !searching && !results.length
        ? <Body>No matches. Try a street address or a landmark nearby.</Body>
        : null}
      <Body>Search results © OpenStreetMap contributors.</Body>
      {notice ? <Notice>{notice}</Notice> : null}
      <Button
        label={locating ? 'Finding you…' : 'Use my current location'}
        icon="navigate-outline"
        variant="secondary"
        disabled={disabled || locating}
        onPress={() => void useCurrent()}
      />
      <Body>
        {pinned
          ? `Pinned at ${selected?.latitude?.toFixed(5)}, ${selected?.longitude?.toFixed(5)}`
          : 'Pick a search result or use your current location.'}
      </Body>
    </>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchField: { flex: 1 },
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
});
