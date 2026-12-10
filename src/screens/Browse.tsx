import { kinds, searchEntries, type Entry, type Kind } from '../../memory';
import { SearchField } from '../components/ui';
import { Body, Button, Choice, Choices, Title, VoiceButton, type VoiceControls } from '../ui/controls';
import { EntryList } from '../ui/entries';

export function Browse({
  peopleOnly,
  entries,
  onOpen,
  onAddPerson,
  query,
  setQuery,
  filter,
  setFilter,
  voice,
}: {
  peopleOnly: boolean;
  entries: Entry[];
  onOpen: (entry: Entry) => void;
  onAddPerson: () => void;
  query: string;
  setQuery: (query: string) => void;
  filter?: Kind;
  setFilter: (kind?: Kind) => void;
  voice: VoiceControls;
}) {
  const results = peopleOnly
    ? entries.filter(entry => entry.kind === 'Person')
    : searchEntries(
        entries.filter(entry => !filter || entry.kind === filter),
        query,
      );

  return (
    <>
      <Title>{peopleOnly ? 'Familiar people' : 'Find a memory'}</Title>
      {peopleOnly ? (
        <Button label="Add a person" icon="person-add-outline" onPress={onAddPerson} />
      ) : (
        <>
          <SearchField
            accessibilityLabel="Search saved entries"
            value={query}
            onChangeText={setQuery}
            placeholder="Search people, places, or items"
            editable={!voice.active}
          />
          <VoiceButton voice={voice} label="Ask by voice" />
          <Choices>
            <Choice label="All" active={!filter} onPress={() => setFilter(undefined)} />
            {kinds.map(kind => (
              <Choice
                key={kind}
                label={kind}
                active={filter === kind}
                onPress={() => setFilter(kind)}
              />
            ))}
          </Choices>
        </>
      )}
      {results.length > 0 ? (
        <EntryList entries={results} onOpen={onOpen} disabled={voice.active} />
      ) : (
        <Body>
          {peopleOnly
            ? 'Save a name, photo, and details you want to remember.'
            : query.trim()
              ? 'No matching entries. Try a person or item name.'
              : 'No entries here yet.'}
        </Body>
      )}
    </>
  );
}
