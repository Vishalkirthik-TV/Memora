import { useState, type FormEvent } from 'react';
import type { Memory, MemoryInput, Person } from '../../types';

interface MemoryFormProps {
  initial?: Memory;
  personId?: string;
  people: Person[];
  onSave: (value: MemoryInput) => Promise<void>;
  onClose: () => void;
}

export default function MemoryForm({ initial, personId: selectedPerson, people, onSave, onClose }: MemoryFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [detail, setDetail] = useState(initial?.detail ?? '');
  const [triggerPhrase, setTriggerPhrase] = useState(initial?.triggerPhrase ?? '');
  const [personId, setPersonId] = useState(initial?.personId ?? selectedPerson ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave({ title, detail, triggerPhrase, personId: personId || null });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this memory.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="modal-form" onSubmit={submit}>
      <label>
        Memory title
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="A story, a favorite, a familiar detail…" required maxLength={140} />
      </label>
      <label>
        What would you like to remember?
        <textarea value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Write the detail in your own words…" rows={4} required maxLength={3000} />
      </label>
      <label>
        Connected person <span className="optional">OPTIONAL</span>
        <select value={personId} onChange={(event) => setPersonId(event.target.value)}>
          <option value="">No person selected</option>
          {people.map((person) => <option value={person.id} key={person.id}>{person.name} · {person.relationship}</option>)}
        </select>
      </label>
      <label>
        Helpful cue <span className="optional">OPTIONAL</span>
        <input value={triggerPhrase} onChange={(event) => setTriggerPhrase(event.target.value)} placeholder="A word or phrase to help find this memory" maxLength={200} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="button button-quiet" onClick={onClose}>Cancel</button>
        <button className="button button-primary" disabled={busy}>
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Save memory'}
        </button>
      </div>
    </form>
  );
}
