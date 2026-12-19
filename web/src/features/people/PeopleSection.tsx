import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import ImagePreview from '../../components/ImagePreview';
import type { Memory, Person } from '../../types';

interface PeopleSectionProps {
  people: Person[];
  memories: Memory[];
  onAdd: () => void;
  onAddMemory: (personId: string) => void;
  onRefresh: () => void;
  onEdit: (person: Person) => void;
  onDelete?: (person: Person) => void;
}

export default function PeopleSection({ people, memories, onAdd, onAddMemory, onRefresh, onEdit, onDelete }: PeopleSectionProps) {
  return (
    <div className="page-content list-page">
      <div className="page-title-row">
        <div>
          <span className="small-kicker">THE FAMILIAR FACES</span>
          <h1>Your people</h1>
          <p>A little context can make a familiar face feel even closer.</p>
        </div>
        <button className="button button-quiet" onClick={onRefresh}>Refresh</button>
        <button className="button button-primary" onClick={onAdd}>
          <Icon name="plus" size={17} /> Add someone
        </button>
      </div>
      {people.length === 0 ? (
        <EmptyState
          icon="people"
          title="Your circle is ready when you are."
          description="Add someone important and keep a few details that make them feel familiar."
          action="Add your first person"
          onAction={onAdd}
        />
      ) : (
        <div className="people-grid">
          {people.map((person, index) => (
            <article className="person-card" key={person.id}>
              {person.photoUrl ? (
                <ImagePreview className="person-avatar person-photo" src={person.photoUrl} alt={person.name} />
              ) : (
                <div className={`person-avatar person-avatar-${index % 4}`}>{person.name.slice(0, 1).toUpperCase()}</div>
              )}
              <div className="person-card-heading">
                <div>
                  <h2>{person.name}</h2>
                  <span className="relationship-pill">{person.relationship}</span>
                </div>
                {person.isMember ? <small>Care Circle</small> : <div className="card-actions">
                  <button className="icon-button" aria-label={`Edit ${person.name}`} onClick={() => onEdit(person)}>
                    <Icon name="edit" size={17} />
                  </button>
                  {onDelete && <button className="icon-button danger-hover" aria-label={`Remove ${person.name}`} onClick={() => onDelete(person)}>
                    <Icon name="trash" size={17} />
                  </button>}
                </div>}
              </div>
              <p>{person.phone || 'Add a phone number to sync with calls'}</p>
              {person.birthday && <p>Birthday · {person.birthday}</p>}
              {person.conversationStarters?.map((cue, i) => <p key={i}>{cue}</p>)}
              <p className="person-context">{person.context || 'A familiar face, held close.'}</p>
              <button className="button button-quiet" onClick={() => onAddMemory(person.id)}>Add memory</button>
              <div className="person-card-foot">
                <span>
                  <Icon name="memory" size={15} />
                  {memories.filter((memory) => memory.personId === person.id).length} connected memories
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
