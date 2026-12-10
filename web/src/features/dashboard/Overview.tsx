import EmptyState from '../../components/EmptyState';
import Icon from '../../components/Icon';
import ImagePreview from '../../components/ImagePreview';
import type { Memory, Person } from '../../types';

interface OverviewProps {
  userName: string;
  people: Person[];
  memories: Memory[];
  totalMemories: number;
  onAddPerson: () => void;
  onAddMemory: () => void;
  onOpenPeople: () => void;
  onOpenMemories: () => void;
  onOpenActivities: () => void;
}

export default function Overview({
  userName,
  people,
  memories,
  totalMemories,
  onAddPerson,
  onAddMemory,
  onOpenPeople,
  onOpenMemories,
  onOpenActivities,
}: OverviewProps) {
  return (
    <div className="page-content">
      <section className="welcome-banner">
        <div className="welcome-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> A CALM SPACE FOR WHAT MATTERS</span>
          <h1>Good to see you, {userName}.</h1>
          <p>Every name, story, and small detail is a thread back to the people you love.</p>
          <div className="welcome-actions">
            <button className="button button-primary" onClick={onAddMemory}><Icon name="plus" size={17} /> Save a memory</button>
            <button className="button button-outline" onClick={onAddPerson}><Icon name="plus" size={17} /> Add a person</button>
            <button className="button button-outline" onClick={onOpenActivities}><Icon name="activities" size={17} /> Explore activities</button>
          </div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-sun" />
          <div className="art-hill art-hill-back" />
          <div className="art-hill art-hill-front" />
          <div className="art-flower flower-one">✳</div>
          <div className="art-flower flower-two">✳</div>
          <div className="art-leaf leaf-one" />
          <div className="art-leaf leaf-two" />
        </div>
      </section>

      <div className="section-heading">
        <div><span className="small-kicker">A LITTLE OVERVIEW</span><h2>Your space, at a glance</h2></div>
        <span className="updated-note"><span className="live-dot" /> Everything is saved to your account</span>
      </div>

      <section className="stat-grid" aria-label="Your saved details">
        <article className="stat-card">
          <span className="stat-icon peach"><Icon name="people" /></span>
          <span className="stat-label">People in your circle</span>
          <strong>{people.length.toString().padStart(2, '0')}</strong>
          <button onClick={onOpenPeople}>View people <Icon name="arrow" size={15} /></button>
        </article>
        <article className="stat-card">
          <span className="stat-icon lavender"><Icon name="memory" /></span>
          <span className="stat-label">Memories kept close</span>
          <strong>{totalMemories.toString().padStart(2, '0')}</strong>
          <button onClick={onOpenMemories}>Browse memories <Icon name="arrow" size={15} /></button>
        </article>
        <article className="quote-card">
          <span className="quote-mark">“</span>
          <p>The smallest details often hold the biggest pieces of us.</p>
          <span>— A GENTLE REMINDER</span>
        </article>
      </section>

      <section className="recent-section">
        <div className="section-heading recent-heading">
          <div><span className="small-kicker">THE LATEST</span><h2>Memories to revisit</h2></div>
          <button className="text-button" onClick={onOpenMemories}>See all <Icon name="arrow" size={15} /></button>
        </div>
        {memories.length === 0 ? (
          <EmptyState
            icon="spark"
            title="Your story starts with a detail."
            description="Save a favorite story, a familiar face, or anything you would like to find again."
            action="Save your first memory"
            onAction={onAddMemory}
          />
        ) : (
          <div className="memory-preview-grid">
            {memories.map((memory, index) => (
              <article className={`memory-preview memory-tone-${index % 3}`} key={memory.id}>
                {memory.photoUrl && (
                  <ImagePreview className="memory-preview-photo" src={memory.photoUrl} alt={memory.title} />
                )}
                <span className="memory-spark"><Icon name={index === 0 ? 'heart' : 'spark'} size={17} /></span>
                <span className="small-kicker">{memory.personName ? `ABOUT ${memory.personName.toUpperCase()}` : 'A PERSONAL NOTE'}</span>
                <h3>{memory.title}</h3>
                <p>{memory.detail}</p>
                <time>{new Date(memory.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</time>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
