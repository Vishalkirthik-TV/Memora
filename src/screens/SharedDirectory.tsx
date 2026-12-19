import { useEffect, useState } from 'react';
import { AppState, Image, View } from 'react-native';
import { request } from '../features/cloud';
import { Body, Button, Choice, Choices, Field, Notice, Section } from '../ui/controls';
import { useTheme } from '../ui/theme';

interface Person { id: string; name: string; phone: string; relationship: string; photoUrl?: string }
interface Memory { id: string; title: string; detail: string; triggerPhrase: string; personId: string; photoUrl?: string }

// Caregivers work directly against the selected directory. Their private
// on-device library and the patient's sync queue are never combined.
export function SharedDirectory({circle, token, settings}: { circle: string; token: string; settings: () => void }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [editor, setEditor] = useState<'people'|'memories'>();
  const [personId, setPerson] = useState('');
  const [id, setId] = useState('');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [extra, setExtra] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const theme = useTheme();
  const headers = { 'X-Care-Circle':circle };

  function edit(kind?: 'people' | 'memories', item?: Memory) {
    setEditor(kind); setId(item?.id ?? ''); setTitle(item?.title ?? '');
    setDetail(item?.detail ?? ''); setExtra(item?.triggerPhrase ?? '');
  }
  async function reload() {
    try {
      const [p,m] = await Promise.all([
        request<{people: Person[]}>('/api/people', token,{headers}),
        request<{memories: Memory[]}>('/api/memories', token,{headers}),
      ]);
      setPeople(p.people); setMemories(m.memories); setError('');
    } catch (e) {
      setPeople([]); setMemories([]); edit();
      setError(e instanceof Error ? e.message : 'Refresh to check your access.');
    }
  }
  useEffect(() => {
    void reload();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void reload(); },30000);
    const sub = AppState.addEventListener('change', status => {
      if (status === 'active') void reload();
      else { setPeople([]); setMemories([]); }
    });
    return () => { clearInterval(timer); sub.remove(); };
  },[circle, token]);
  async function save() {
    if (!editor || busy) return;
    setBusy(true);
    try {
      const data = editor === 'people' ? { name:title, relationship:detail, phone:extra }
        : { title, detail, personId:personId || null, triggerPhrase:extra };
      await request('/api/' + editor + (id ? '/' + id : ''), token,
        { headers, method:id ? 'PATCH' : 'POST',body:JSON.stringify(data) });
      edit(); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save.'); }
    finally { setBusy(false); }
  }
  return <>
    <Button label="Circle and profile settings" variant="secondary" onPress={settings} />
    {!!error && <Notice>{error}</Notice>}
    {editor ? <>
      <Section>{editor === 'people' ? 'Add someone' : 'Shared memory'}</Section>
      <Field accessibilityLabel="Name or title" value={title} onChangeText={setTitle} placeholder={editor === 'people' ? 'Name' : 'Title'} />
      <Field accessibilityLabel="Detail" value={detail} onChangeText={setDetail} placeholder={editor === 'people' ? 'Relationship' : 'What happened?'} multiline />
      <Field accessibilityLabel="Phone or call cues" value={extra} onChangeText={setExtra} placeholder={editor === 'people' ? 'Phone with country code' : 'Call cues'} />
      <Button label="Save" disabled={busy} onPress={save} /><Button label="Cancel" disabled={busy} variant="secondary" onPress={() => edit()} />
    </> : <>
      <Section>Familiar people</Section>
      <Choices><Choice label="All" active={!personId} onPress={() => setPerson('')} />
        {people.map(p => <Choice key={p.id} label={p.name} active={personId === p.id} onPress={() => setPerson(p.id)} />)}
      </Choices>
      {people.filter(p => p.id === personId).map(p => <View key={p.id} style={{gap:6}}>
        {p.photoUrl && <Image source={{uri:p.photoUrl}} style={{height:74,width:74,borderRadius:37}} />}
        <Body>{p.relationship} · {p.phone}</Body>
      </View>)}
      <Button label="Add person" onPress={() => edit('people')} variant="secondary" />
      <Button label="Add memory" onPress={() => edit('memories')} />
      <Section>Shared memories</Section>
      {memories.filter(m => !personId || m.personId === personId).map(m =>
        <View key={m.id} style={{padding:14,borderRadius:18,gap:8,backgroundColor:theme.surfaceSecondary}}>
          <Section>{m.title}</Section><Body>{m.detail}</Body>
          {m.photoUrl && <Image source={{uri:m.photoUrl}} style={{height:154,borderRadius:15}} />}
          <Button label="Edit memory" variant="secondary" onPress={() => { setPerson(m.personId || ''); edit('memories',m); }} />
        </View>)}
      <Button label="Refresh" variant="secondary" onPress={reload} />
    </>}
  </>;
}
