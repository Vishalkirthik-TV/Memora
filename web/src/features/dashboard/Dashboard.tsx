import { useCallback, useEffect, useMemo, useState } from 'react';
import { memoriesApi, peopleApi } from '../../api';
import BrandLogo from '../../components/BrandLogo';
import Icon from '../../components/Icon';
import ModalFrame from '../../components/ModalFrame';
import MemoryForm from '../memories/MemoryForm';
import MemoriesSection from '../memories/MemoriesSection';
import PersonForm from '../people/PersonForm';
import PeopleSection from '../people/PeopleSection';
import ActivitiesSection from '../activities/ActivitiesSection';
import { getErrorMessage } from '../../lib/errors';
import type { Memory, MemoryInput, Person, PersonInput, User } from '../../types';
import Overview from './Overview';

type Theme = 'light' | 'dark';
type Section = 'overview' | 'people' | 'memories' | 'activities';
type Modal = { kind: 'person'; person?: Person } | { kind: 'memory'; memory?: Memory; personId?: string } | null;

interface DashboardProps {
  user: User;
  onCircle: () => void;
  circleName?: string;
  onSignOut: () => Promise<void>;
  onOpenLanding: () => void;
  theme: Theme;
  onToggleTheme: () => void;
}

export default function Dashboard({ user, onCircle, circleName, onSignOut, onOpenLanding, theme, onToggleTheme }: DashboardProps) {
  const [section, setSection] = useState<Section>('overview');
  const [people, setPeople] = useState<Person[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [peopleResult, memoryResult] = await Promise.all([peopleApi.list(), memoriesApi.list()]);
      setPeople(peopleResult.people);
      setMemories(memoryResult.memories);
    } catch (loadError) {
      setPeople([]); setMemories([]);
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const recentMemories = useMemo(() => memories.slice(0, 3), [memories]);
  const greetingName = user.displayName.trim().split(/\s+/)[0] || 'there';

  async function savePerson(value: PersonInput, initial?: Person) {
    if (initial) await peopleApi.update(initial.id, value);
    else await peopleApi.create(value);
    await reload();
    setNotice(initial ? 'Person details updated.' : 'Person added to your circle.');
  }

  async function saveMemory(value: MemoryInput, initial?: Memory) {
    if (initial) await memoriesApi.update(initial.id, value);
    else await memoriesApi.create(value);
    await reload();
    setNotice(initial ? 'Memory updated.' : 'Memory saved for another day.');
  }

  async function deletePerson(person: Person) {
    if (!window.confirm(`Remove ${person.name} from your people? Connected memories will stay saved.`)) return;
    try {
      await peopleApi.remove(person.id);
      await reload();
      setNotice('Person removed.');
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    }
  }

  async function deleteMemory(memory: Memory) {
    if (!window.confirm(`Delete “${memory.title}”? This cannot be undone.`)) return;
    try {
      await memoriesApi.remove(memory.id);
      await reload();
      setNotice('Memory deleted.');
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    }
  }

  async function signOut() {
    setError('');
    try {
      await onSignOut();
    } catch (signOutError) {
      setError(getErrorMessage(signOutError));
    }
  }

  const currentLabel = section === 'overview' ? 'YOUR SPACE' : section === 'people' ? 'YOUR PEOPLE' :
    section === 'memories' ? 'YOUR MEMORIES' : 'ACTIVITIES';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <BrandLogo className="side-brand" onClick={onOpenLanding} />
        <div className="side-caption">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <button className={section === 'overview' ? 'selected' : ''} onClick={() => setSection('overview')}>
            <Icon name="home" size={18} /> Overview
          </button>
          <button className={section === 'people' ? 'selected' : ''} onClick={() => { setSection('people'); void reload(); }}>
            <Icon name="people" size={18} /> People <span className="nav-count">{people.length}</span>
          </button>
          <button className={section === 'memories' ? 'selected' : ''} onClick={() => { setSection('memories'); void reload(); }}>
            <Icon name="memory" size={18} /> Memories <span className="nav-count">{memories.length}</span>
          </button>
          <button className={section === 'activities' ? 'selected' : ''} onClick={() => setSection('activities')}>
            <Icon name="activities" size={18} /> Activities
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-card-icon"><Icon name="heart" size={17} /></span>
            <strong>Your space, your pace.</strong>
            <p>A private place for the details you choose to keep.</p>
          </div>
          <div className="profile-row">
            <span className="avatar">{greetingName.charAt(0).toUpperCase()}</span>
            <span className="profile-copy"><strong>{user.displayName}</strong><small>{user.email}</small></span>
            <button className="icon-button signout-button" onClick={() => void signOut()} aria-label="Sign out">
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="topbar">
          <BrandLogo className="mobile-brand" onClick={onOpenLanding} />
          <div className="breadcrumb">{currentLabel}</div>
          <div className="topbar-actions">
            <button className="theme-toggle cc-toggle" onClick={onCircle} aria-label="Care Circle and profile settings">
              <Icon name="people" size={18} />{circleName || 'Care Circle'}
            </button>
            <button className="theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
              <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
              <span>{theme === 'light' ? 'Evening mode' : 'Daylight mode'}</span>
            </button>
          </div>
        </header>
        <div className="content-wrap">
          {error && <div className="alert" role="alert"><span>{error}</span><button onClick={() => void reload()}>Try again</button></div>}
          {loading ? (
            <div className="loading-state"><span className="spinner" /><p>Opening your space…</p></div>
          ) : section === 'overview' ? (
            <Overview
              userName={greetingName}
              people={people}
              memories={recentMemories}
              totalMemories={memories.length}
              onAddPerson={() => setModal({ kind: 'person' })}
              onAddMemory={() => setModal({ kind: 'memory' })}
              onOpenPeople={() => { setSection('people'); void reload(); }}
              onOpenMemories={() => { setSection('memories'); void reload(); }}
              onOpenActivities={() => setSection('activities')}
            />
          ) : section === 'people' ? (
            <PeopleSection
              onRefresh={() => void reload()}
              onAddMemory={personId => setModal({ kind: 'memory', personId })}
              people={people}
              memories={memories}
              onAdd={() => setModal({ kind: 'person' })}
              onEdit={(person) => setModal({ kind: 'person', person })}
              onDelete={user.setup === 'complete' && user.role === 'caregiver' ? undefined : (person) => void deletePerson(person)}
            />
          ) : section === 'memories' ? (
            <MemoriesSection
              memories={memories}
              onAdd={() => setModal({ kind: 'memory' })}
              onEdit={(memory) => setModal({ kind: 'memory', memory })}
              onDelete={user.setup === 'complete' && user.role === 'caregiver' ? undefined : (memory) => void deleteMemory(memory)}
            />
          ) : (
            <ActivitiesSection />
          )}
        </div>
      </main>

      {notice && <div className="toast" role="status"><span className="toast-check">✓</span>{notice}</div>}
      {modal && (
        <ModalFrame
          title={modal.kind === 'person'
            ? modal.person ? 'A familiar face' : 'Add someone familiar'
            : modal.memory ? 'Keep this memory close' : 'Save a little detail'}
          onClose={() => setModal(null)}
        >
          {modal.kind === 'person' ? (
            <PersonForm initial={modal.person} onSave={(value) => savePerson(value, modal.person)} onClose={() => setModal(null)} />
          ) : (
            <MemoryForm personId={modal.personId} initial={modal.memory} people={people} onSave={(value) => saveMemory(value, modal.memory)} onClose={() => setModal(null)} />
          )}
        </ModalFrame>
      )}
    </div>
  );
}
