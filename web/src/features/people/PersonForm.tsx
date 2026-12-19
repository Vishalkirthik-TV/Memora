import { useState, type FormEvent } from 'react';
import type { Person, PersonInput } from '../../types';

interface PersonFormProps {
  initial?: Person;
  onSave: (value: PersonInput) => Promise<void>;
  onClose: () => void;
}

export default function PersonForm({ initial, onSave, onClose }: PersonFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [relationship, setRelationship] = useState(initial?.relationship ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [context, setContext] = useState(initial?.context ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave({ name, relationship, context, phone });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this person.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="modal-form" onSubmit={submit}>
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Maya" required maxLength={100} />
      </label>
      <label>
        Relationship
        <input value={relationship} onChange={(event) => setRelationship(event.target.value)} placeholder="e.g. Daughter" required maxLength={80} />
      </label>
      <label>
        Phone with country code
        <input type="tel" autoComplete="off" value={phone} onChange={event => setPhone(event.target.value)}
          placeholder="+91 98765 43210" required maxLength={48} />
      </label>
      <label>
        A little context <span className="optional">OPTIONAL</span>
        <textarea value={context} onChange={(event) => setContext(event.target.value)} placeholder="A detail that helps you feel connected…" rows={4} maxLength={1000} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="button button-quiet" onClick={onClose}>Cancel</button>
        <button className="button button-primary" disabled={busy}>
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Add person'}
        </button>
      </div>
    </form>
  );
}
