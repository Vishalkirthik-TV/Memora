import { useEffect, useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import ActivitySession from './ActivitySession';
import { activityCatalog, activityCategories, type ActivityCategory, type ActivityDefinition } from './catalog';
import { readActivityHistory, writeActivityHistory, type ActivityCompletion } from './history';

type Filter = 'All' | ActivityCategory;

const categoryDetails: Record<ActivityCategory, string> = {
  Games: 'Visual puzzles and gentle games. Play without a timer.',
  'Quick prompts': 'Short questions about familiar things, one step at a time.',
  'Calm moments': 'Optional, guided pauses you can stop whenever you like.',
};

const filters: Filter[] = ['All', ...activityCategories];

export default function ActivitiesSection() {
  const [filter, setFilter] = useState<Filter>('All');
  const [selected, setSelected] = useState<ActivityDefinition | null>(null);
  const [history, setHistory] = useState<ActivityCompletion[]>([]);
  const [notice, setNotice] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [storageReady, setStorageReady] = useState(true);

  useEffect(() => {
    try {
      setHistory(readActivityHistory(window.localStorage));
    } catch (error) {
      setStorageReady(false);
      setHistoryError(error instanceof Error
        ? `Activity history could not be read: ${error.message}`
        : 'Activity history could not be read in this browser.');
    }
  }, []);

  const groupedActivities = useMemo(() => {
    const visible = filter === 'All' ? activityCatalog : activityCatalog.filter(activity => activity.category === filter);
    return filter === 'All'
      ? activityCategories.map(category => ({
          category,
          activities: visible.filter(activity => activity.category === category),
        }))
      : [{ category: filter, activities: visible }];
  }, [filter]);

  const lastSevenDays = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentCount = history.filter(item => Date.parse(item.completedAt) >= lastSevenDays).length;
  const latest = history.slice(0, 3);

  function completeActivity(activity: ActivityDefinition) {
    const next = [{ activityId: activity.id, completedAt: new Date().toISOString() }, ...history].slice(0, 100);
    setHistory(next);
    setSelected(null);
    setNotice(`${activity.title} finished. Thank you for spending that time together.`);

    if (!storageReady) return;
    try {
      writeActivityHistory(next, window.localStorage);
    } catch (error) {
      setStorageReady(false);
      setHistoryError(error instanceof Error
        ? `This activity finished, but its history could not be saved: ${error.message}`
        : 'This activity finished, but its history could not be saved in this browser.');
    }
  }

  if (selected) {
    return (
      <div className="grid gap-5">
        {notice && <p className="m-0 rounded-lg bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))] px-4 py-3 text-sm text-[var(--green)]" role="status">{notice}</p>}
        <ActivitySession activity={selected} onBack={() => setSelected(null)} onComplete={() => completeActivity(selected)} />
      </div>
    );
  }

  return (
    <div className="page-content">
      <section className="relative overflow-hidden rounded-2xl border border-[color:color-mix(in_srgb,var(--accent)_12%,var(--line))] bg-[var(--surface-tint)] p-6 sm:p-8">
        <div className="relative z-10 grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="max-w-2xl">
            <span className="eyebrow"><span className="eyebrow-dot" /> A LITTLE TIME, YOUR WAY</span>
            <h1 className="mb-2 mt-4 font-serif text-4xl font-normal leading-tight tracking-[-.035em] text-[var(--ink)] sm:text-5xl">Choose what feels right.</h1>
            <p className="m-0 max-w-xl text-sm leading-7 text-[var(--ink-soft)]">
              Find a gentle game, a small prompt, or a quiet moment. Play alone or with someone you trust.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 lg:min-w-48">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-pale)] text-[var(--accent)]"><Icon name="activities" size={20} /></span>
            <span><strong className="block text-lg text-[var(--ink)]">{recentCount}</strong><small className="text-xs text-[var(--ink-faint)]">completed this week</small></span>
          </div>
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute -right-7 -top-20 select-none font-serif text-[250px] leading-none text-[color:color-mix(in_srgb,var(--accent)_8%,transparent)]">✿</span>
      </section>

      <section className="grid gap-4" aria-label="Activity library">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="small-kicker">THE ACTIVITY LIBRARY</span>
            <h2 className="mb-0 mt-1 font-serif text-2xl font-normal text-[var(--ink)]">A few ways to begin</h2>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter activities">
            {filters.map(item => (
              <button
                key={item}
                className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${filter === item ? 'border-[var(--accent)] bg-[var(--accent-pale)] text-[var(--accent)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:border-[var(--accent)]'}`}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {groupedActivities.map(group => (
          <section key={group.category} className="grid gap-3" aria-labelledby={`activity-group-${group.category.replaceAll(' ', '-')}`}>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h3 id={`activity-group-${group.category.replaceAll(' ', '-')}`} className="m-0 text-lg font-semibold text-[var(--ink)]">
                {group.category} <span className="text-sm font-normal text-[var(--ink-faint)]">· {group.activities.length}</span>
              </h3>
              <p className="m-0 text-xs text-[var(--ink-faint)]">{categoryDetails[group.category]}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {group.activities.map(activity => (
                <article key={activity.id} className="flex min-h-[220px] flex-col rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 transition hover:border-[color:color-mix(in_srgb,var(--accent)_45%,var(--line))]">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--accent-pale)] text-[var(--accent)]">
                      <Icon name={activity.icon} size={21} />
                    </span>
                    <div className="min-w-0">
                      <h4 className="m-0 text-base font-semibold leading-6 text-[var(--ink)]">{activity.title}</h4>
                      <p className="mb-0 mt-2 text-sm leading-6 text-[var(--ink-soft)]">{activity.description}</p>
                    </div>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-faint)]"><Icon name="clock" size={15} /> {activity.length}</span>
                    <button className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-pale)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]" onClick={() => { setNotice(''); setSelected(activity); }}>
                      Start activity <Icon name="arrow" size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </section>

      <section className="grid gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 md:grid-cols-[minmax(0,1fr)_minmax(250px,.8fr)] md:items-start">
        <div>
          <span className="small-kicker">YOUR RECENT MOMENTS</span>
          <h2 className="mb-0 mt-1 font-serif text-xl font-normal text-[var(--ink)]">A gentle look back</h2>
          {historyError && <p className="mb-0 mt-3 rounded-lg bg-[var(--surface-tint)] px-3 py-2 text-sm leading-6 text-[var(--ink-soft)]" role="alert">{historyError}</p>}
          {latest.length === 0 && !historyError && <p className="mb-0 mt-3 text-sm leading-6 text-[var(--ink-faint)]">Completed activities will appear here. There are no scores or answers to keep.</p>}
          {latest.length > 0 && (
            <ul className="mb-0 mt-3 grid list-none gap-2 p-0">
              {latest.map((item, index) => {
                const activity = activityCatalog.find(candidate => candidate.id === item.activityId);
                return (
                  <li key={`${item.completedAt}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--page)] px-3 py-2.5 text-sm">
                    <span className="font-medium text-[var(--ink)]">{activity?.title ?? 'Activity'}</span>
                    <time className="text-xs text-[var(--ink-faint)]" dateTime={item.completedAt}>{new Date(item.completedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <p className="m-0 flex items-start gap-2 rounded-lg bg-[var(--surface-tint)] p-4 text-xs leading-5 text-[var(--ink-soft)]">
          <Icon name="shield" size={16} className="mt-0.5 shrink-0 text-[var(--green)]" />
          Only activity names and finish times are saved in this browser. Answers and scores are never stored, and this history is not synced to the mobile app.
        </p>
      </section>
      {notice && <p className="m-0 rounded-lg bg-[color:color-mix(in_srgb,var(--green)_12%,var(--surface))] px-4 py-3 text-sm text-[var(--green)]" role="status">{notice}</p>}
    </div>
  );
}

