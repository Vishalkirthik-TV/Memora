import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import ImagePreview from '../../components/ImagePreview';
import type { Memory } from '../../types';

interface MemoriesSectionProps {
  memories: Memory[];
  onAdd: () => void;
  onEdit: (memory: Memory) => void;
  onDelete?: (memory: Memory) => void;
}

export default function MemoriesSection({ memories, onAdd, onEdit, onDelete }: MemoriesSectionProps) {
  return (
    <div className="page-content list-page">
      <div className="page-title-row">
        <div>
          <span className="small-kicker">THE DETAILS THAT STAY</span>
          <h1>Your memories</h1>
          <p>Keep stories, cues, and the little things you want to come back to.</p>
        </div>
        <button className="button button-primary" onClick={onAdd}>
          <Icon name="plus" size={17} /> Save a memory
        </button>
      </div>
      {memories.length === 0 ? (
        <EmptyState
          icon="memory"
          title="No memories saved just yet."
          description="Write a small story or helpful cue. It will be here when you need it."
          action="Save your first memory"
          onAction={onAdd}
        />
      ) : (
        <div className="memory-list">
          {memories.map((memory, index) => (
            <article className={`memory-row memory-tone-${index % 3}`} key={memory.id}>
              {memory.photoUrl ? (
                <ImagePreview className="memory-row-photo" src={memory.photoUrl} alt={memory.title} />
              ) : (
                <span className="memory-row-mark"><Icon name="heart" size={18} /></span>
              )}
              <div className="memory-row-copy">
                <div className="memory-row-meta">
                  <span className="small-kicker">{memory.personName ? `ABOUT ${memory.personName.toUpperCase()}` : 'A PERSONAL NOTE'}</span>
                  <time>{new Date(memory.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</time>
                </div>
                <h2>{memory.title}</h2>
                <p>{memory.detail}</p>
                {memory.triggerPhrase && (
                  <span className="cue-pill"><Icon name="spark" size={13} /> {memory.triggerPhrase}</span>
                )}
              </div>
              <div className="card-actions">
                <button className="icon-button" aria-label={`Edit ${memory.title}`} onClick={() => onEdit(memory)}>
                  <Icon name="edit" size={17} />
                </button>
                {onDelete && <button className="icon-button danger-hover" aria-label={`Delete ${memory.title}`} onClick={() => onDelete(memory)}>
                  <Icon name="trash" size={17} />
                </button>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
